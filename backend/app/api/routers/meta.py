from __future__ import annotations

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select, text

from app.api.deps import Session, Settings, Tts
from app.db import models as m
from app.schemas import meta as ms
from app.services import browse, views

router = APIRouter(tags=["meta"])


@router.get("/health", response_model=ms.Health, response_model_by_alias=True)
async def health(session: Session) -> ms.Health:
    try:
        await session.execute(text("SELECT 1"))
        concepts = await session.scalar(select(func.count()).select_from(m.Concept)) or 0
        scenarios = await session.scalar(select(func.count()).select_from(m.Scenario)) or 0
    except Exception:
        return ms.Health(status="ok", db=False, content=ms.ContentCounts(concepts=0, scenarios=0))
    return ms.Health(
        status="ok", db=True, content=ms.ContentCounts(concepts=concepts, scenarios=scenarios)
    )


@router.get("/meta", response_model=ms.Meta)
async def meta(session: Session, settings: Settings, tts: Tts) -> ms.Meta:
    async def count(model: type[m.Base]) -> int:
        return await session.scalar(select(func.count()).select_from(model)) or 0

    return ms.Meta(
        themes=await browse.theme_summaries(session),
        packs=await browse.pack_summaries(session),
        counts=ms.Counts(
            concepts=await count(m.Concept),
            examples=await count(m.Example),
            scenarios=await count(m.Scenario),
            rules=await count(m.SoundRule),
            false_friends=await count(m.FalseFriend),
        ),
        tts=ms.TtsInfo(
            provider="elevenlabs" if settings.tts_available else "none",
            monthly_budget=settings.tts_monthly_char_budget,
            used_this_month=await tts.used_this_month(session),
        ),
    )


@router.get("/themes/{theme_id}", response_model=ms.ThemeDetail)
async def theme(theme_id: str, session: Session) -> ms.ThemeDetail:
    found = await browse.theme_summaries(session, [theme_id])
    if not found:
        raise HTTPException(404, f"unknown theme '{theme_id}'")
    ids = (await session.execute(browse.concept_id_query(theme=theme_id))).scalars().all()
    return ms.ThemeDetail(theme=found[0], concepts=await views.summaries(session, ids))


@router.get("/packs/{pack_id}", response_model=ms.PackDetail)
async def pack(pack_id: str, session: Session) -> ms.PackDetail:
    found = await browse.pack_summaries(session, [pack_id])
    if not found:
        raise HTTPException(404, f"unknown pack '{pack_id}'")
    ids = (await session.execute(browse.concept_id_query(pack=pack_id))).scalars().all()
    return ms.PackDetail(pack=found[0], concepts=await views.summaries(session, ids))
