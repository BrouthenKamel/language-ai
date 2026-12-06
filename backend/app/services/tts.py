"""Text-to-speech: provider protocol, ElevenLabs client, on-disk cache and monthly budget.

Cache key = sha256("text|lang|voice|model|v1"); files live at ``MEDIA_DIR/audio/aa/bb/<hash>.mp3``.
The budget is reserved atomically in ``tts_usage`` *before* calling the provider (and refunded on
failure), so concurrent requests can never overspend. A per-hash lock collapses duplicate work.
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import os
from datetime import UTC, datetime
from pathlib import Path
from typing import Protocol

import httpx
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas.audio import AudioOut
from app.services.audio_refs import ResolvedAudio
from app.settings import AppSettings

log = logging.getLogger(__name__)

CACHE_VERSION = "v1"
VOICES: dict[str, dict[str, str]] = {
    "es": {"female": "UOIqAnmS11Reiei1Ytkc", "male": "t9LRTh3y1ioN00e9wsNh"},
    "ca": {"female": "22wGiua3VrViwSfoX1vU", "male": "Qf6wJh7xW5d5QXlxHMqf"},
    "it": {"female": "gfKKsLN1k0oYYN9n2dXX", "male": "W71zT1VwIFFx3mMGH2uZ"},
}
MODELS = {"es": "eleven_flash_v2_5", "it": "eleven_flash_v2_5", "ca": "eleven_v4_turbo"}


class TtsProvider(Protocol):
    async def synthesize(self, text: str, lang: str, voice_id: str, model_id: str) -> bytes: ...


class ElevenLabsProvider:
    URL = "https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"

    def __init__(self, api_key: str, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._client = httpx.AsyncClient(timeout=30.0, transport=transport)
        self._key = api_key

    async def synthesize(self, text: str, lang: str, voice_id: str, model_id: str) -> bytes:
        resp = await self._client.post(
            self.URL.format(voice_id=voice_id),
            params={"output_format": "mp3_44100_64"},
            headers={"xi-api-key": self._key, "accept": "audio/mpeg"},
            json={"text": text, "model_id": model_id, "language_code": lang},
        )
        resp.raise_for_status()
        return resp.content

    async def aclose(self) -> None:
        await self._client.aclose()


def audio_hash(text: str, lang: str, voice_id: str, model_id: str) -> str:
    return hashlib.sha256(
        f"{text}|{lang}|{voice_id}|{model_id}|{CACHE_VERSION}".encode()
    ).hexdigest()


def rel_path(h: str) -> str:
    return f"audio/{h[:2]}/{h[2:4]}/{h}.mp3"


def month_key(now: datetime | None = None) -> str:
    return (now or datetime.now(UTC)).strftime("%Y-%m")


class TtsService:
    def __init__(
        self,
        provider: TtsProvider | None,
        media_dir: Path,
        monthly_budget: int,
        enabled: bool = True,
    ) -> None:
        self.provider = provider
        self.media_dir = media_dir
        self.budget = monthly_budget
        self.enabled = enabled and provider is not None
        self._locks: dict[str, asyncio.Lock] = {}

    async def used_this_month(self, session: AsyncSession) -> int:
        return (
            await session.scalar(select(m.TtsUsage.chars).where(m.TtsUsage.month == month_key()))
        ) or 0

    async def _reserve(self, session: AsyncSession, chars: int) -> bool:
        if chars > self.budget:
            return False
        base = pg_insert(m.TtsUsage).values(month=month_key(), chars=chars)
        stmt = base.on_conflict_do_update(
            index_elements=["month"],
            set_={"chars": m.TtsUsage.chars + chars},
            where=m.TtsUsage.chars + chars <= self.budget,
        ).returning(m.TtsUsage.chars)
        got = (await session.execute(stmt)).first() is not None
        await session.commit()
        return got

    async def _refund(self, session: AsyncSession, chars: int) -> None:
        await session.execute(
            update(m.TtsUsage)
            .where(m.TtsUsage.month == month_key())
            .values(chars=m.TtsUsage.chars - chars)
        )
        await session.commit()

    def lookup(self, spec: ResolvedAudio) -> tuple[str, str, str] | None:
        """(hash, voice, model) for target languages, None for browser-voice languages."""
        if spec.lang not in VOICES:
            return None
        voice = VOICES[spec.lang][spec.voice]
        model = MODELS[spec.lang]
        return audio_hash(spec.text, spec.lang, voice, model), voice, model

    def _url(self, h: str) -> str:
        return "/media/" + rel_path(h)

    async def get_audio(
        self, session: AsyncSession, spec: ResolvedAudio, generate: bool
    ) -> AudioOut:
        def out(url: str | None, cached: bool, reason: str | None = None) -> AudioOut:
            return AudioOut(
                url=url,
                text=spec.text,
                lang=spec.lang,
                cached=cached,
                reason=reason,  # type: ignore[arg-type]
            )

        info = self.lookup(spec)
        if info is None:
            return out(None, False, "disabled")
        h, voice, model = info
        path = self.media_dir / rel_path(h)
        if path.exists():
            return out(self._url(h), True)
        if not generate:
            return out(None, False, "not_cached")
        if not self.enabled or self.provider is None:
            return out(None, False, "disabled")

        async with self._locks.setdefault(h, asyncio.Lock()):
            try:
                if path.exists():  # another request finished while we waited
                    return out(self._url(h), True)
                chars = len(spec.text)
                if not await self._reserve(session, chars):
                    return out(None, False, "budget")
                try:
                    data = await self.provider.synthesize(spec.text, spec.lang, voice, model)
                    if not data:
                        raise RuntimeError("empty audio")
                except Exception as exc:
                    log.exception("tts synthesis failed for %s", spec.ref)
                    await self._refund(session, chars)
                    # 401/402/403/429 from ElevenLabs = bad key, exhausted credits or rate limit
                    status = (
                        exc.response.status_code if isinstance(exc, httpx.HTTPStatusError) else 0
                    )
                    return out(None, False, "quota" if status in (401, 402, 403, 429) else "error")
                path.parent.mkdir(parents=True, exist_ok=True)
                tmp = path.with_suffix(f".{os.getpid()}.tmp")
                tmp.write_bytes(data)
                tmp.replace(path)
                await session.execute(
                    pg_insert(m.AudioAsset)
                    .values(
                        hash=h,
                        ref=spec.ref,
                        text=spec.text,
                        lang=spec.lang,
                        voice_id=voice,
                        model_id=model,
                        path=rel_path(h),
                        chars=chars,
                    )
                    .on_conflict_do_nothing(index_elements=["hash"])
                )
                await session.commit()
                return out(self._url(h), False)
            finally:
                self._locks.pop(h, None)


def build_tts(cfg: AppSettings) -> TtsService:
    provider = ElevenLabsProvider(cfg.elevenlabs_api_key) if cfg.tts_available else None
    return TtsService(provider, cfg.media_dir, cfg.tts_monthly_char_budget, cfg.tts_enabled)
