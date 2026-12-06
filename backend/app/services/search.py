"""Accent- and harakat-insensitive search over lemmas, alternatives and English glosses."""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas.misc import SearchHit
from app.services.textutil import fold

CANDIDATE_CAP = 500


@dataclass(frozen=True)
class _Match:
    rank: int
    matched: str


def match_rank(query: str, variant: str) -> int | None:
    """0 exact, 1 prefix, 2 word-prefix, 3 substring, None no match (both already folded)."""
    if variant == query:
        return 0
    if variant.startswith(query):
        return 1
    if f" {query}" in variant:
        return 2
    if query in variant:
        return 3
    return None


def _best(query: str, variants: list[str], originals: list[str]) -> _Match | None:
    best: _Match | None = None
    for norm_v, orig in zip(variants, originals, strict=False):
        rank = match_rank(query, norm_v)
        if rank is not None and (best is None or rank < best.rank):
            best = _Match(rank, orig)
    return best


def _like(query: str) -> str:
    escaped = query.replace("\\", "\\\\").replace("%", r"\%").replace("_", r"\_")
    return f"%{escaped}%"


async def search(session: AsyncSession, q: str, limit: int = 20) -> list[SearchHit]:
    query = fold(q)
    if not query:
        return []
    pattern = _like(query)
    hits: dict[tuple[str, str], tuple[tuple[int, int, str, str], SearchHit]] = {}

    def offer(rank: int, freq: int, hit: SearchHit) -> None:
        key = (hit.concept_id, hit.lang)
        order = (rank, -freq, hit.concept_id, hit.lang)
        if key not in hits or order < hits[key][0]:
            hits[key] = (order, hit)

    form_rows = await session.execute(
        select(m.Form, m.Concept)
        .join(m.Concept, m.Concept.id == m.Form.concept_id)
        .where(m.Form.search_norm.like(pattern, escape="\\"))
        .limit(CANDIDATE_CAP)
    )
    for form, concept in form_rows.all():
        match = _best(query, form.search_norm.split("|"), [form.lemma, *form.alt])
        if match:
            offer(
                match.rank, concept.freq,
                SearchHit(
                    concept_id=concept.id, lang=form.lang, matched=match.matched,  # type: ignore[arg-type]
                    gloss_en=concept.gloss_en, emoji=concept.emoji, theme=concept.theme_id,
                ),
            )  # fmt: skip

    gloss_rows = await session.execute(
        select(m.Concept)
        .where(m.Concept.gloss_norm.like(pattern, escape="\\"))
        .limit(CANDIDATE_CAP)
    )
    for concept in gloss_rows.scalars():
        rank = match_rank(query, concept.gloss_norm)
        if rank is not None:
            offer(
                rank, concept.freq,
                SearchHit(
                    concept_id=concept.id, lang="en", matched=concept.gloss_en,
                    gloss_en=concept.gloss_en, emoji=concept.emoji, theme=concept.theme_id,
                ),
            )  # fmt: skip

    return [hit for _, hit in sorted(hits.values(), key=lambda x: x[0])[:limit]]
