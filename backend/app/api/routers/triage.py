from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import exists, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.api.deps import Session
from app.db import models as m
from app.schemas.common import Ok, Target
from app.schemas.misc import TriageIn, TriageNext
from app.services import srs_queue, views
from app.services.user_settings import get_user_settings

router = APIRouter(prefix="/triage", tags=["triage"])
USER_ID = 1


@router.get("/next", response_model=TriageNext)
async def next_items(
    session: Session,
    lang: Target | None = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 30,
) -> TriageNext:
    lang = lang or (await get_user_settings(session)).focus_lang
    pending = (
        ~exists().where(
            m.TriageDecision.concept_id == m.Concept.id,
            m.TriageDecision.user_id == USER_ID,
            m.TriageDecision.lang == lang,
        )
    ) & (
        ~exists().where(
            m.SrsCard.concept_id == m.Concept.id,
            m.SrsCard.user_id == USER_ID,
            m.SrsCard.lang == lang,
        )
    )
    remaining = await session.scalar(select(func.count()).select_from(m.Concept).where(pending))
    ids = (
        (
            await session.execute(
                select(m.Concept.id)
                .join(m.Form, (m.Form.concept_id == m.Concept.id) & (m.Form.lang == lang))
                .where(pending)
                .order_by(m.Concept.freq.desc(), m.Form.transfer_score.desc(), m.Concept.id)
                .limit(limit)
            )
        )
        .scalars()
        .all()
    )
    return TriageNext(items=await views.summaries(session, ids), remaining=remaining or 0)


@router.post("", response_model=Ok)
async def decide(body: TriageIn, session: Session) -> Ok:
    if await session.get(m.Concept, body.concept_id) is None:
        raise HTTPException(404, f"unknown concept '{body.concept_id}'")
    stmt = pg_insert(m.TriageDecision).values(
        user_id=USER_ID, concept_id=body.concept_id, lang=body.lang, verdict=body.verdict
    )
    await session.execute(
        stmt.on_conflict_do_update(
            index_elements=["user_id", "concept_id", "lang"],
            set_={"verdict": stmt.excluded.verdict, "decided_at": func.now()},
        )
    )
    if body.verdict == "learn":
        await srs_queue.ensure_cards(session, [body.concept_id], body.lang)
    await session.commit()
    return Ok()
