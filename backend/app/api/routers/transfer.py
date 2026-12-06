from __future__ import annotations

from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import Session
from app.db import models as m
from app.schemas import misc
from app.schemas.common import TARGETS, Target
from app.schemas.concept import Etymology
from app.services import browse, views
from app.services.textutil import fold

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
            example=next(
                (
                    misc.RuleExampleLite(source=e.source, target=e.target, gloss_en=e.gloss_en)
                    for e in r.examples
                    if not e.exception
                ),
                None,
            ),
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
    by_concept: dict[str, list[m.Etymology]] = {}
    for r in rows:
        by_concept.setdefault(r.concept_id, []).append(r)
    summaries = {s.id: s for s in await views.summaries(session, list(by_concept))}
    # main etymology = the one covering most targets; group concepts sharing the same etymon
    groups: dict[str, list[str]] = {}
    main: dict[str, m.Etymology] = {}
    for cid, ets in by_concept.items():
        if cid not in summaries:
            continue
        main[cid] = max(ets, key=lambda e: (len([x for x in e.langs if x in TARGETS]), -e.position))
        groups.setdefault(fold(main[cid].form), []).append(cid)

    def kept_of(cid: str) -> dict[str, bool]:
        langs = {x for e in by_concept[cid] for x in e.langs}
        return {t: t in langs for t in TARGETS}

    items = []
    for cids in groups.values():
        rep = min(cids, key=lambda c: (len(summaries[c].forms["es"].lemma), -summaries[c].freq, c))
        kept = kept_of(rep)
        items.append((sum(kept.values()), summaries[rep].freq, rep, kept, cids))
    items.sort(key=lambda t: (-t[0], -t[1], t[2]))
    return misc.LoanList(
        items=[
            misc.LoanItem(
                concept=summaries[rep],
                etymology=Etymology.model_validate(main[rep]),
                etymologies=[Etymology.model_validate(e) for e in by_concept[rep]],
                kept=kept,  # type: ignore[arg-type]
                kept_langs=[t for t in TARGETS if kept[t]],  # type: ignore[misc]
                also_in=[summaries[c] for c in sorted(cids) if c != rep],
            )
            for _, _, rep, kept, cids in items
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
