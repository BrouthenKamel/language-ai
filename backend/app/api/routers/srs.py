from __future__ import annotations

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select

from app.api.deps import Session
from app.db import models as m
from app.schemas import srs as ss
from app.schemas.common import TARGETS, Target
from app.services import fsrs_service, grading, srs_queue, stats
from app.services.user_settings import get_user_settings

router = APIRouter(prefix="/srs", tags=["srs"])
USER_ID = 1


@router.post("/cards", response_model=ss.CardsOut)
async def create_cards(body: ss.CardsIn, session: Session) -> ss.CardsOut:
    created = await srs_queue.ensure_cards(session, body.concept_ids, body.lang)
    await session.commit()
    return ss.CardsOut(created=created)


@router.get("/queue", response_model=ss.Queue)
async def queue(
    session: Session,
    lang: Target | None = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> ss.Queue:
    cfg = await get_user_settings(session)
    return await srs_queue.build_queue(session, lang or cfg.focus_lang, limit, cfg.daily_new_limit)


@router.post("/check", response_model=ss.CheckOut)
async def check(body: ss.CheckIn, session: Session) -> ss.CheckOut:
    card = await session.get(m.SrsCard, body.card_id)
    if card is None or card.user_id != USER_ID:
        raise HTTPException(404, "unknown card")
    rows = {
        f.lang: f
        for f in (
            await session.execute(select(m.Form).where(m.Form.concept_id == card.concept_id))
        ).scalars()
    }
    forms = {k: grading.FormSpec(f.lemma, f.article, tuple(f.alt)) for k, f in rows.items()}
    expected = forms[card.lang]
    siblings: dict[str, grading.FormSpec] = {
        t: forms[t] for t in TARGETS if t != card.lang and t in forms
    }
    v = grading.grade(body.answer, expected, siblings)
    accepted = grading.accepted_forms(expected)
    hit = None
    if v.sibling_lang and v.sibling_form:
        spec = forms[v.sibling_lang]
        pair = {card.lang, v.sibling_lang}
        links = (
            await session.execute(
                select(m.Link)
                .where(
                    m.Link.concept_id == card.concept_id,
                    m.Link.type.in_(["divergent", "false_friend", "partial_cognate"]),
                    m.Link.note.is_not(None),
                )
                .order_by(m.Link.position)
            )
        ).scalars()
        note = next((ln.note for ln in links if {ln.a, ln.b} == pair), None)
        hit = ss.SiblingHit(
            lang=v.sibling_lang,  # type: ignore[arg-type]
            form=spec.lemma, article=spec.article,
            display=grading.with_article(spec.lemma, spec.article), note=note,
        )  # fmt: skip
    return ss.CheckOut(
        verdict=v.verdict,  # type: ignore[arg-type]
        expected=grading.with_article(expected.lemma, expected.article),
        expected_lemma=expected.lemma,
        expected_article=expected.article,
        accepted=accepted,
        sibling=hit,
        suggested_rating=v.rating,  # type: ignore[arg-type]
    )


@router.post("/review", response_model=ss.ReviewOut)
async def review(body: ss.ReviewIn, session: Session) -> ss.ReviewOut:
    card = await session.get(m.SrsCard, body.card_id, with_for_update=True)
    if card is None or card.user_id != USER_ID:
        raise HTTPException(404, "unknown card")
    now = datetime.now(UTC)
    before = fsrs_service.apply_review(card, body.rating, now)
    session.add(
        m.SrsReview(
            user_id=USER_ID, card_id=card.id, rating=body.rating, state_before=before,
            answer=body.answer, interference_lang=body.interference_lang,
            duration_ms=body.duration_ms, reviewed_at=now,
        )
    )  # fmt: skip
    await session.commit()
    return ss.ReviewOut(
        card_id=card.id,
        due=card.due.isoformat(),
        interval_days=round(max((card.due - now).total_seconds(), 0) / 86400, 3),
        state=card.state,
    )


@router.get("/stats", response_model=ss.Stats)
async def get_stats(session: Session, lang: Target | None = None) -> ss.Stats:
    cfg = await get_user_settings(session)
    return await stats.srs_stats(session, lang or cfg.focus_lang, cfg.daily_new_limit)


@router.get("/summary", response_model=ss.Summary)
async def get_summary(
    session: Session, since: datetime | None = None, lang: Target | None = None
) -> ss.Summary:
    cfg = await get_user_settings(session)
    return await stats.srs_summary(session, lang or cfg.focus_lang, since)
