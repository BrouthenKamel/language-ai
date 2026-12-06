"""Triage inbox helpers shared by /triage and /srs/stats."""

from __future__ import annotations

from sqlalchemy import ColumnElement, exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m

USER_ID = 1
LABELS = ("free", "bridge", "new", "trap")


def pending_clause(lang: str) -> ColumnElement[bool]:
    """Concepts with neither a triage decision nor a card for ``lang``."""
    return (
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


async def remaining_count(session: AsyncSession, lang: str) -> int:
    return (
        await session.scalar(
            select(func.count()).select_from(m.Concept).where(pending_clause(lang))
        )
        or 0
    )


async def remaining_by_label(session: AsyncSession, lang: str) -> dict[str, int]:
    rows = (
        await session.execute(
            select(m.Form.transfer_label, func.count())
            .join(m.Concept, m.Concept.id == m.Form.concept_id)
            .where(m.Form.lang == lang, pending_clause(lang))
            .group_by(m.Form.transfer_label)
        )
    ).all()
    out = dict.fromkeys(LABELS, 0)
    for label, n in rows:
        if label in out:
            out[label] = n
    return out


async def decision_counts(session: AsyncSession, lang: str) -> dict[str, int]:
    rows = (
        await session.execute(
            select(m.TriageDecision.verdict, func.count())
            .where(m.TriageDecision.user_id == USER_ID, m.TriageDecision.lang == lang)
            .group_by(m.TriageDecision.verdict)
        )
    ).all()
    out = {"known": 0, "learn": 0}
    out.update(dict(rows))
    return out
