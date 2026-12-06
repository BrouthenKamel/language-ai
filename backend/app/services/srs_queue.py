"""Card creation and queue assembly (due first, then new up to the daily limit)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import case, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas import srs as ss
from app.services import fsrs_service, views
from app.services.clock import local_day_start
from app.services.textutil import fold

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


@dataclass
class Selection:
    due: list[m.SrsCard]
    new: list[m.SrsCard]


def merge_ratio(due: list[Any], new: list[Any]) -> list[Any]:
    """Alternate 1 new : 3 due while both exist, then the remainder."""
    out: list[Any] = []
    di = ni = 0
    while di < len(due) or ni < len(new):
        if ni < len(new) and (di >= len(due) or len(out) % 4 == 0):
            out.append(new[ni])
            ni += 1
        else:
            out.append(due[di])
            di += 1
    return out


async def select_cards(session: AsyncSession, lang: str, daily_new_limit: int) -> Selection:
    """Cards that may appear in the queue now: staged, buried and capped, one per concept."""
    now = datetime.now(UTC)
    day0 = local_day_start(now)
    base = (m.SrsCard.user_id == USER_ID) & (m.SrsCard.lang == lang)
    due_cards = list(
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
                m.SrsCard.user_id == USER_ID, m.SrsCard.first_reviewed_at >= day0
            )
        )
        or 0
    )
    allowed = max(daily_new_limit - introduced, 0)
    new_all = list(
        (
            await session.execute(
                select(m.SrsCard)
                .where(base, m.SrsCard.state == "new")
                .order_by(KIND_RANK, m.SrsCard.created_at, m.SrsCard.id)
            )
        )
        .scalars()
        .all()
    )
    # kinds reviewed today per concept (siblings of a different kind are buried until tomorrow)
    today_kinds: dict[str, set[str]] = {}
    for cid, kind in (
        await session.execute(
            select(m.SrsCard.concept_id, m.SrsCard.kind)
            .join(m.SrsReview, m.SrsReview.card_id == m.SrsCard.id)
            .where(base, m.SrsReview.reviewed_at >= day0)
            .distinct()
        )
    ).all():
        today_kinds.setdefault(cid, set()).add(kind)
    # recognize reviewed >= Good before today unlocks listen / produce
    unlocked = set(
        (
            await session.execute(
                select(m.SrsCard.concept_id)
                .join(m.SrsReview, m.SrsReview.card_id == m.SrsCard.id)
                .where(
                    base,
                    m.SrsCard.kind == "recognize",
                    m.SrsReview.rating >= 3,
                    m.SrsReview.reviewed_at < day0,
                )
                .distinct()
            )
        )
        .scalars()
        .all()
    )

    def buried(c: m.SrsCard) -> bool:
        return bool(today_kinds.get(c.concept_id, set()) - {c.kind})

    due_cards = [c for c in due_cards if not buried(c)]
    new_all = [
        c for c in new_all if not buried(c) and (c.kind == "recognize" or c.concept_id in unlocked)
    ]
    # produce cards whose EN prompt equals the answer teach nothing
    produce_ids = {c.concept_id for c in [*due_cards, *new_all] if c.kind == "produce"}
    trivial: set[str] = set()
    if produce_ids:
        for cid, gloss, lemma in (
            await session.execute(
                select(m.Concept.id, m.Concept.gloss_en, m.Form.lemma)
                .join(m.Form, m.Form.concept_id == m.Concept.id)
                .where(m.Concept.id.in_(produce_ids), m.Form.lang == lang)
            )
        ).all():
            if fold(gloss) == fold(lemma):
                trivial.add(cid)
    due_cards = [c for c in due_cards if not (c.kind == "produce" and c.concept_id in trivial)]
    new_all = [c for c in new_all if not (c.kind == "produce" and c.concept_id in trivial)]

    seen: set[str] = set()
    due_one: list[m.SrsCard] = []
    for c in due_cards:
        if c.concept_id not in seen:
            seen.add(c.concept_id)
            due_one.append(c)
    new_one: list[m.SrsCard] = []
    for c in new_all:
        if c.concept_id not in seen and len(new_one) < allowed:
            seen.add(c.concept_id)
            new_one.append(c)
    return Selection(due_one, new_one)


async def intervals_for(card: m.SrsCard, now: datetime) -> dict[str, int]:
    out = {}
    for rating in (1, 2, 3, 4):
        due = fsrs_service.preview_due(card, rating, now)
        out[str(rating)] = max(int((due - now).total_seconds()), 0)
    return out


async def build_queue(
    session: AsyncSession, lang: str, limit: int, daily_new_limit: int
) -> ss.Queue:
    now = datetime.now(UTC)
    sel = await select_cards(session, lang, daily_new_limit)
    picked = interleave(merge_ratio(sel.due, sel.new)[:limit], lambda c: c.concept_id)
    details = {d.id: d for d in await views.details(session, list({c.concept_id for c in picked}))}
    items = [
        ss.QueueItem(
            card_id=c.id,
            kind=c.kind,
            lang=c.lang,
            state=c.state,
            concept=details[c.concept_id],  # type: ignore[arg-type]
            intervals=await intervals_for(c, now),
        )
        for c in picked
        if c.concept_id in details
    ]
    return ss.Queue(
        items=items, due_count=len(sel.due), new_count=len(sel.new),
        due_now=len(sel.due), new_available=len(sel.new),
    )  # fmt: skip
