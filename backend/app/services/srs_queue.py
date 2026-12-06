"""Card creation and queue assembly (due first, then new up to the daily limit)."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import case, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas import srs as ss
from app.services import views
from app.services.clock import local_day_start

USER_ID = 1
KINDS = ("recognize", "produce", "listen")
# new cards: introduce every concept's recognition card before its produce card, so a small
# daily limit spreads over distinct concepts instead of exhausting one concept's three cards
KIND_RANK = case({"recognize": 0, "listen": 1, "produce": 2}, value=m.SrsCard.kind, else_=3)


async def ensure_cards(session: AsyncSession, concept_ids: list[str], lang: str) -> int:
    """Create the three cards for each existing concept (idempotent); return how many are new."""
    existing = set(
        (await session.execute(select(m.Concept.id).where(m.Concept.id.in_(concept_ids))))
        .scalars()
        .all()
    )
    rows = [
        dict(user_id=USER_ID, concept_id=cid, lang=lang, kind=k, state="new")
        for cid in dict.fromkeys(concept_ids)
        if cid in existing
        for k in KINDS
    ]
    if not rows:
        return 0
    stmt = (
        pg_insert(m.SrsCard)
        .values(rows)
        .on_conflict_do_nothing(index_elements=["user_id", "concept_id", "lang", "kind"])
        .returning(m.SrsCard.id)
    )
    return len((await session.execute(stmt)).all())


def interleave(items: list[Any], key: Any) -> list[Any]:
    """Reorder greedily so the same concept never appears twice in a row when avoidable."""
    pending = list(items)
    out: list[Any] = []
    while pending:
        last = key(out[-1]) if out else None
        idx = next((i for i, it in enumerate(pending) if key(it) != last), 0)
        out.append(pending.pop(idx))
    return out


async def build_queue(
    session: AsyncSession, lang: str, limit: int, daily_new_limit: int
) -> ss.Queue:
    now = datetime.now(UTC)
    base = (m.SrsCard.user_id == USER_ID) & (m.SrsCard.lang == lang)
    due_cards = (
        (
            await session.execute(
                select(m.SrsCard)
                .where(base, m.SrsCard.state != "new", m.SrsCard.due <= now)
                .order_by(m.SrsCard.due, m.SrsCard.id)
            )
        )
        .scalars()
        .all()
    )
    introduced = (
        await session.scalar(
            select(func.count()).where(
                m.SrsCard.user_id == USER_ID,
                m.SrsCard.first_reviewed_at >= local_day_start(now),
            )
        )
        or 0
    )
    allowed = max(daily_new_limit - introduced, 0)
    new_cards = (
        (
            await session.execute(
                select(m.SrsCard)
                .where(base, m.SrsCard.state == "new")
                .order_by(KIND_RANK, m.SrsCard.created_at, m.SrsCard.id)
                .limit(allowed)
            )
        )
        .scalars()
        .all()
    )
    picked = interleave([*due_cards, *new_cards][:limit], lambda c: c.concept_id)
    details = {d.id: d for d in await views.details(session, list({c.concept_id for c in picked}))}
    items = [
        ss.QueueItem(
            card_id=c.id,
            kind=c.kind,
            lang=c.lang,
            state=c.state,
            concept=details[c.concept_id],  # type: ignore[arg-type]
        )
        for c in picked
        if c.concept_id in details
    ]
    return ss.Queue(items=items, due_count=len(due_cards), new_count=len(new_cards))
