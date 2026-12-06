from __future__ import annotations

from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import Session
from app.db import models as m
from app.schemas import misc
from app.schemas.common import Target
from app.schemas.concept import Etymology
from app.services import browse, views

router = APIRouter(tags=["transfer"])


async def _rules(session: AsyncSession, rule_id: str | None = None) -> list[misc.RuleOut]:
    from sqlalchemy.orm import selectinload

    q = select(m.SoundRule).options(selectinload(m.SoundRule.examples)).order_by(m.SoundRule.id)
    if rule_id:
        q = q.where(m.SoundRule.id == rule_id)
    return [
        misc.RuleOut(
            id=r.id, title=r.title, from_lang=r.from_lang, to_lang=r.to_lang,  # type: ignore[arg-type]
            category=r.category, reliability=r.reliability,  # type: ignore[arg-type]
            explanation_md=r.explanation_md, coverage=r.coverage,
            examples=[misc.RuleExampleOut.model_validate(e) for e in r.examples],
        )
        for r in (await session.execute(q)).scalars()
    ]  # fmt: skip


@router.get("/rules", response_model=misc.RuleList)
async def rules(session: Session) -> misc.RuleList:
    return misc.RuleList(items=await _rules(session))


@router.get("/rules/{rule_id}", response_model=misc.RuleDetail)
async def rule(rule_id: str, session: Session) -> misc.RuleDetail:
    found = await _rules(session, rule_id)
    if not found:
        raise HTTPException(404, f"unknown rule '{rule_id}'")
    ids = (
        (
            await session.execute(
                browse.concept_id_query().where(
                    m.Concept.id.in_(
                        select(m.RuleConcept.concept_id).where(m.RuleConcept.rule_id == rule_id)
                    )
                )
            )
        )
        .scalars()
        .all()
    )
    return misc.RuleDetail(**found[0].model_dump(), concepts=await views.summaries(session, ids))


@router.get("/false-friends", response_model=misc.FalseFriendList)
async def false_friends(session: Session, lang: Target | None = None) -> misc.FalseFriendList:
    q = select(m.FalseFriend).order_by(m.FalseFriend.severity.desc(), m.FalseFriend.id)
    if lang:
        q = q.where(m.FalseFriend.lang == lang)
    rows = (await session.execute(q)).scalars().all()
    return misc.FalseFriendList(items=[views.false_friend_out(r) for r in rows])


@router.get("/loans", response_model=misc.LoanList)
async def loans(session: Session) -> misc.LoanList:
    rows = (
        (
            await session.execute(
                select(m.Etymology)
                .where(
                    m.Etymology.source_lang == "ar", m.Etymology.confidence.in_(["high", "medium"])
                )
                .order_by(m.Etymology.concept_id, m.Etymology.position)
            )
        )
        .scalars()
        .all()
    )
    summaries = {
        s.id: s
        for s in await views.summaries(session, list(dict.fromkeys(r.concept_id for r in rows)))
    }
    return misc.LoanList(
        items=[
            misc.LoanItem(concept=summaries[r.concept_id], etymology=Etymology.model_validate(r))
            for r in rows
            if r.concept_id in summaries
        ]
    )


@router.get("/divergences", response_model=misc.DivergenceList)
async def divergences(session: Session, theme: str | None = None) -> misc.DivergenceList:
    q = (
        select(m.Link.concept_id, m.Link.note)
        .join(m.Concept, m.Concept.id == m.Link.concept_id)
        .where(m.Link.type == "divergent")
        .order_by(m.Link.concept_id, m.Link.position)
    )
    if theme:
        q = q.where(m.Concept.theme_id == theme)
    notes: dict[str, str | None] = {}
    for cid, note in (await session.execute(q)).all():
        notes.setdefault(cid, note)
    summaries = await views.summaries(session, list(notes))
    return misc.DivergenceList(
        items=[misc.DivergenceItem(concept=s, note=notes[s.id]) for s in summaries]
    )
