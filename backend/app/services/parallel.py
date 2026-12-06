"""Rows for the six-language "Rosetta" table (/parallel)."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any, Literal

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db import models as m
from app.schemas import concept as s
from app.schemas.common import ALL, TARGETS
from app.services import browse, views
from app.services.textutil import fold, norm

Contrast = Literal["all", "diverge", "false_friend", "arabic_loan"]
CHUNK = 200


def _row(c: m.Concept, ff_langs: set[str]) -> s.ParallelRow:
    forms = {f.lang: f for f in c.forms}
    tgt_norms = {fold(forms[t].lemma) for t in TARGETS}
    ff = {t for t in TARGETS if t in ff_langs}
    ff |= {x for lk in c.links if lk.type == "false_friend" for x in (lk.a, lk.b) if x in TARGETS}
    loan = any(e.source_lang == "ar" and e.confidence != "low" for e in c.etymologies) or any(
        lk.type == "loan" and "ar" in (lk.a, lk.b) for lk in c.links
    )
    return s.ParallelRow(
        id=c.id, theme=c.theme_id, subtheme=c.subtheme_id, pos=c.pos, emoji=c.emoji,
        gloss_en=c.gloss_en,
        forms={k: s.ParallelForm.model_validate(forms[k]) for k in ALL},
        links=[s.ParallelLink(a=lk.a, b=lk.b, type=lk.type) for lk in c.links],  # type: ignore[arg-type]
        false_friend_langs=sorted(ff),  # type: ignore[arg-type]
        arabic_loan=loan,
        targets_diverge=len(tgt_norms) > 1,
    )  # fmt: skip


def _keep(r: s.ParallelRow, contrast: Contrast) -> bool:
    if contrast == "diverge":
        return r.targets_diverge
    if contrast == "false_friend":
        return bool(r.false_friend_langs)
    if contrast == "arabic_loan":
        return r.arabic_loan
    return True


async def _rows(session: AsyncSession, ids: Sequence[str]) -> list[s.ParallelRow]:
    if not ids:
        return []
    concepts = (
        (
            await session.execute(
                select(m.Concept)
                .where(m.Concept.id.in_(ids))
                .options(
                    selectinload(m.Concept.forms),
                    selectinload(m.Concept.links),
                    selectinload(m.Concept.etymologies),
                )
            )
        )
        .scalars()
        .all()
    )
    ff = await views._false_friends(session, concepts)
    by_id = {c.id: _row(c, {f.lang for f in ff.get(c.id, [])}) for c in concepts}
    return [by_id[i] for i in ids if i in by_id]


def _ids_query(theme: str | None, subtheme: str | None, q: str | None) -> Select[Any]:
    base = browse.concept_id_query(theme=theme, subtheme=subtheme)
    if q and (needle := q.strip()):
        hit = select(m.Form.concept_id).where(
            m.Form.search_norm.contains(norm(needle), autoescape=True)
        )
        base = base.where(
            m.Concept.id.in_(hit)
            | func.lower(m.Concept.gloss_en).contains(needle.lower(), autoescape=True)
        )
    return base


async def parallel_rows(
    session: AsyncSession,
    *,
    theme: str | None,
    subtheme: str | None,
    q: str | None,
    contrast: Contrast,
    limit: int,
    offset: int,
) -> s.ParallelList:
    base = _ids_query(theme, subtheme, q)
    if contrast == "all":
        total = await session.scalar(
            select(func.count()).select_from(base.order_by(None).subquery())
        )
        ids = (await session.execute(base.limit(limit).offset(offset))).scalars().all()
        return s.ParallelList(items=await _rows(session, ids), total=total or 0)
    all_ids = (await session.execute(base)).scalars().all()
    kept: list[s.ParallelRow] = []
    for i in range(0, len(all_ids), CHUNK):
        kept += [r for r in await _rows(session, all_ids[i : i + CHUNK]) if _keep(r, contrast)]
    return s.ParallelList(items=kept[offset : offset + limit], total=len(kept))
