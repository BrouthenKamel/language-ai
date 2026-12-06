from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.api.deps import Session, Tts
from app.schemas.audio import AudioOut
from app.services.audio_refs import BadRef, RefNotFound, resolve_ref

router = APIRouter(tags=["audio"])


@router.get("/audio", response_model=AudioOut)
async def audio(session: Session, tts: Tts, ref: str, generate: bool = False) -> AudioOut:
    try:
        spec = await resolve_ref(session, ref)
    except BadRef as exc:
        raise HTTPException(422, str(exc)) from exc
    except RefNotFound as exc:
        raise HTTPException(404, f"unknown audio ref '{ref}'") from exc
    return await tts.get_audio(session, spec, generate)
