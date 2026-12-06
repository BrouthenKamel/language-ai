"""Build API view models (ConceptSummary / ConceptDetail ...) from ORM rows.

Everything here is batch-oriented: given N concept ids it issues a constant number of queries
(selectinload for relations, one query each for study state, triage, rule matches, false
friends and sibling navigation), never one query per concept.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Sequence
from typing import Any

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db import models as m
from app.schemas import concept as s
from app.schemas.common import ALL, TARGETS
from app.services.textutil import norm

USER_ID = 1
STATE_RANK = {"new": 0, "learning": 1, "relearning": 2, "review": 3}


def false_friend_out(ff: m.FalseFriend) -> s.FalseFriend:
    return s.FalseFriend.model_validate(ff)


async def fetch_concepts(
    session: AsyncSession, ids: Sequence[str], *, detail: bool
) -> list[m.Concept]:
    """Load concepts (preserving the order of ``ids``) with the relations the view needs."""
    if not ids:
        return []
    opts: list[Any] = [selectinload(m.Concept.forms), selectinload(m.Concept.pack_links)]
    if detail:
        opts += [
            selectinload(m.Concept.etymologies),
            selectinload(m.Concept.links),
            selectinload(m.Concept.examples).selectinload(m.Example.texts),
        ]
    rows = (
        (await session.execute(select(m.Concept).where(m.Concept.id.in_(ids)).options(*opts)))
        .scalars()
        .all()
    )
    by_id = {c.id: c for c in rows}
    return [by_id[i] for i in ids if i in by_id]


async def _user_state(
    session: AsyncSession, ids: Sequence[str]
) -> tuple[dict[str, dict[str, s.CardStateLite]], dict[str, dict[str, str]]]:
    study: dict[str, dict[str, s.CardStateLite]] = defaultdict(dict)
    cards = (
        await session.execute(
            select(m.SrsCard.concept_id, m.SrsCard.lang, m.SrsCard.state, m.SrsCard.due).where(
                m.SrsCard.user_id == USER_ID, m.SrsCard.concept_id.in_(ids)
            )
        )
    ).all()
    best: dict[tuple[str, str], tuple[str, Any]] = {}
    for cid, lang, state, due in cards:
        key = (cid, lang)
        prev = best.get(key)
        if prev is None:
            best[key] = (state, due)
        else:
            top = state if STATE_RANK[state] > STATE_RANK[prev[0]] else prev[0]
            best[key] = (top, min(due, prev[1]))
    for (cid, lang), (state, due) in best.items():
        study[cid][lang] = s.CardStateLite(state=state, due=due.isoformat())  # type: ignore[arg-type]

    triage: dict[str, dict[str, str]] = defaultdict(dict)
    for cid, lang, verdict in (
        await session.execute(
            select(
                m.TriageDecision.concept_id, m.TriageDecision.lang, m.TriageDecision.verdict
            ).where(m.TriageDecision.user_id == USER_ID, m.TriageDecision.concept_id.in_(ids))
        )
    ).all():
        triage[cid][lang] = verdict
    return study, triage


def _transfer(c: m.Concept) -> dict[str, s.Transfer]:
    forms = {f.lang: f for f in c.forms}
    out: dict[str, s.Transfer] = {}
    for t in TARGETS:
        f = forms[t]
        out[t] = s.Transfer(
            score=f.transfer_score or 0,
            label=f.transfer_label or "new",  # type: ignore[arg-type]
            via=f.transfer_via,  # type: ignore[arg-type]
            via_word=f.transfer_via_word,
            rule_id=f.transfer_rule_id,
        )
    return out


def _summary_fields(
    c: m.Concept,
    study: dict[str, dict[str, s.CardStateLite]],
    triage: dict[str, dict[str, str]],
) -> dict[str, Any]:
    return dict(
        id=c.id, theme=c.theme_id, subtheme=c.subtheme_id, pos=c.pos, cefr=c.cefr, freq=c.freq,
        emoji=c.emoji, gloss_en=c.gloss_en,
        packs=sorted(p.pack_id for p in c.pack_links),
        transfer=_transfer(c),
        study={t: study.get(c.id, {}).get(t) for t in TARGETS},
        triaged={t: triage.get(c.id, {}).get(t) for t in TARGETS},
    )  # fmt: skip


async def summaries(session: AsyncSession, ids: Sequence[str]) -> list[s.ConceptSummary]:
    concepts = await fetch_concepts(session, ids, detail=False)
    study, triage = await _user_state(session, [c.id for c in concepts])
    out = []
    for c in concepts:
        forms = {f.lang: s.FormLite.model_validate(f) for f in c.forms}
        out.append(
            s.ConceptSummary(
                **_summary_fields(c, study, triage),
                forms={k: forms[k] for k in ALL},
            )
        )
    return out


async def _rule_matches(
    session: AsyncSession, concepts: Sequence[m.Concept]
) -> dict[str, list[s.RuleMatch]]:
    by_id = {c.id: {f.lang: f for f in c.forms} for c in concepts}
    rows = (
        await session.execute(
            select(m.RuleConcept.concept_id, m.SoundRule)
            .join(m.SoundRule, m.SoundRule.id == m.RuleConcept.rule_id)
            .where(m.RuleConcept.concept_id.in_(by_id))
            .order_by(m.SoundRule.id)
        )
    ).all()
    out: dict[str, list[s.RuleMatch]] = defaultdict(list)
    for cid, rule in rows:
        forms = by_id[cid]
        out[cid].append(
            s.RuleMatch(
                rule_id=rule.id, title=rule.title, from_lang=rule.from_lang,  # type: ignore[arg-type]
                to_lang=rule.to_lang,  # type: ignore[arg-type]
                source=forms[rule.from_lang].lemma, target=forms[rule.to_lang].lemma,
            )
        )  # fmt: skip
    return out


async def _false_friends(
    session: AsyncSession, concepts: Sequence[m.Concept]
) -> dict[str, list[s.FalseFriend]]:
    norms: dict[str, dict[str, set[str]]] = {}
    everything: set[str] = set()
    for c in concepts:
        per_lang: dict[str, set[str]] = {}
        for f in c.forms:
            if f.lang in TARGETS:
                per_lang[f.lang] = {norm(x) for x in [f.lemma, *f.alt]} - {""}
                everything |= per_lang[f.lang]
        norms[c.id] = per_lang
    if not everything:
        return {}
    rows = (
        (
            await session.execute(
                select(m.FalseFriend)
                .where(
                    or_(
                        m.FalseFriend.word_norm.in_(everything),
                        m.FalseFriend.say_norm.in_(everything),
                    )
                )
                .order_by(m.FalseFriend.severity.desc(), m.FalseFriend.id)
            )
        )
        .scalars()
        .all()
    )
    out: dict[str, list[s.FalseFriend]] = defaultdict(list)
    for c in concepts:
        for ff in rows:
            n = norms[c.id].get(ff.lang, set())
            if ff.word_norm in n or ff.say_norm in n:
                out[c.id].append(false_friend_out(ff))
    return out


async def _siblings(session: AsyncSession, concepts: Sequence[m.Concept]) -> dict[str, s.Siblings]:
    out: dict[str, s.Siblings] = {}
    for theme_id, sub_id in {(c.theme_id, c.subtheme_id) for c in concepts}:
        ids = (
            (
                await session.execute(
                    select(m.Concept.id)
                    .where(m.Concept.theme_id == theme_id, m.Concept.subtheme_id == sub_id)
                    .order_by(m.Concept.freq.desc(), m.Concept.id)
                )
            )
            .scalars()
            .all()
        )
        for i, cid in enumerate(ids):
            out[cid] = s.Siblings(
                prev=ids[i - 1] if i > 0 else None, next=ids[i + 1] if i + 1 < len(ids) else None
            )
    return out


async def details(session: AsyncSession, ids: Sequence[str]) -> list[s.ConceptDetail]:
    concepts = await fetch_concepts(session, ids, detail=True)
    study, triage = await _user_state(session, [c.id for c in concepts])
    rule_matches = await _rule_matches(session, concepts)
    false_friends = await _false_friends(session, concepts)
    siblings = await _siblings(session, concepts)
    out: list[s.ConceptDetail] = []
    for c in concepts:
        forms = {f.lang: s.Form.model_validate(f) for f in c.forms}
        examples = []
        for ex in c.examples:
            texts = {t.lang: t for t in ex.texts}
            examples.append(
                s.Example(
                    id=ex.id, register=ex.register,  # type: ignore[arg-type]
                    text={k: texts[k].text for k in ALL if k in texts},
                    highlight={
                        k: s.Highlight(start=t.hl_start, end=t.hl_end)
                        for k, t in texts.items()
                        if k in TARGETS and t.hl_start is not None and t.hl_end is not None
                    },
                )
            )  # fmt: skip
        out.append(
            s.ConceptDetail(
                **_summary_fields(c, study, triage),
                forms={k: forms[k] for k in ALL},
                note=c.note,
                etymology=[s.Etymology.model_validate(e) for e in c.etymologies],
                links=[s.Link.model_validate(link) for link in c.links],
                examples=examples,
                rule_matches=rule_matches.get(c.id, []),
                false_friends=false_friends.get(c.id, []),
                siblings=siblings.get(c.id, s.Siblings()),
            )
        )
    return out
