"""``python -m app.cli seed | audio-prewarm``."""

from __future__ import annotations

import argparse
import asyncio
import logging

from sqlalchemy import select

from app.db import models as m
from app.db.session import get_engine, get_sessionmaker
from app.services import seeder
from app.services.audio_refs import resolve_ref
from app.services.loader import load_content
from app.services.tts import build_tts
from app.settings import get_settings

log = logging.getLogger("pont.cli")


async def run_seed(strict: bool) -> seeder.SeedReport:
    bundle = load_content(get_settings().content_dir, strict=strict)
    async with get_sessionmaker()() as session:
        report = await seeder.seed(session, bundle)
        await session.commit()
    return report


async def run_prewarm(pack: str, langs: list[str], dry_run: bool) -> None:
    cfg = get_settings()
    tts = build_tts(cfg)
    async with get_sessionmaker()() as session:
        ids = (
            (
                await session.execute(
                    select(m.ConceptPack.concept_id)
                    .join(m.Concept, m.Concept.id == m.ConceptPack.concept_id)
                    .where(m.ConceptPack.pack_id == pack)
                    .order_by(m.Concept.freq.desc(), m.Concept.id)
                )
            )
            .scalars()
            .all()
        )
        generated = cached = needed = 0
        for lang in langs:
            for cid in ids:
                spec = await resolve_ref(session, f"c:{cid}:{lang}")
                info = tts.lookup(spec)
                if info is None:
                    continue
                if (tts.media_dir / f"audio/{info[0][:2]}/{info[0][2:4]}/{info[0]}.mp3").exists():
                    cached += 1
                    continue
                needed += len(spec.text)
                if dry_run:
                    continue
                result = await tts.get_audio(session, spec, generate=True)
                if result.reason == "budget":
                    print("budget reached, stopping")
                    break
                if result.reason:
                    print(f"{spec.ref}: {result.reason}")
                    continue
                generated += 1
        print(f"pack={pack} concepts={len(ids)} cached={cached} generated={generated} "
              f"chars_missing={needed} used={await tts.used_this_month(session)}"
              f"/{cfg.tts_monthly_char_budget}")  # fmt: skip
    if tts.provider is not None and hasattr(tts.provider, "aclose"):
        await tts.provider.aclose()


async def run_reset_user(user_id: int = 1) -> dict[str, int]:
    """Delete one user's learning state (cards, reviews, triage, runs, settings)."""
    from sqlalchemy import delete

    tables = (m.SrsReview, m.SrsCard, m.TriageDecision, m.ScenarioRun, m.UserSettings)
    counts: dict[str, int] = {}
    async with get_sessionmaker()() as session:
        for model in tables:
            res = await session.execute(delete(model).where(model.user_id == user_id))
            counts[model.__tablename__] = int(res.rowcount or 0)  # type: ignore[attr-defined]
        await session.commit()
    return counts


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    parser = argparse.ArgumentParser(prog="app.cli")
    sub = parser.add_subparsers(dest="cmd", required=True)
    p_seed = sub.add_parser("seed", help="idempotently upsert all content")
    p_seed.add_argument("--strict", action="store_true", help="fail on any invalid content file")
    p_audio = sub.add_parser("audio-prewarm", help="pre-generate audio for a pack")
    p_audio.add_argument("--pack", default="first_72h")
    p_audio.add_argument("--langs", default="es,ca,it")
    p_audio.add_argument("--dry-run", action="store_true")
    sub.add_parser("reset-user", help="delete SRS/triage/scenario/settings data for user 1")
    args = parser.parse_args()

    async def go() -> None:
        try:
            if args.cmd == "seed":
                print(await run_seed(args.strict))
            elif args.cmd == "reset-user":
                print(await run_reset_user())
            else:
                await run_prewarm(args.pack, args.langs.split(","), args.dry_run)
        finally:
            await get_engine().dispose()

    asyncio.run(go())


if __name__ == "__main__":
    main()
