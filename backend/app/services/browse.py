"""Theme / pack / concept-list queries (ordering, filters, per-theme progress)."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Sequence
from typing import Any

from sqlalchemy import Select, distinct, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas import meta as ms
from app.schemas.common import TARGETS

USER_ID = 1
MATURE_STABILITY = 21.0  # days: FSRS stability at which a card counts as mature


async def progress_counts(
    session: AsyncSession,
) -> dict[tuple[str, str], tuple[int, int, int]]:
    """(theme_id, lang) -> (studied, known, mature) concept counts for the user."""
    out: dict[tuple[str, str], list[int]] = defaultdict(lambda: [0, 0, 0])
    studied = await session.execute(
        select(m.Concept.theme_id, m.SrsCard.lang, func.count(distinct(m.SrsCard.concept_id)))
        .join(m.Concept, m.Concept.id == m.SrsCard.concept_id)
        .where(m.SrsCard.user_id == USER_ID)
        .group_by(m.Concept.theme_id, m.SrsCard.lang)
    )
    for theme, lang, n in studied.all():
        out[(theme, lang)][0] = n
    known = await session.execute(
        select(m.Concept.theme_id, m.TriageDecision.lang, func.count())
        .join(m.Concept, m.Concept.id == m.TriageDecision.concept_id)
        .where(m.TriageDecision.user_id == USER_ID, m.TriageDecision.verdict == "known")
        .group_by(m.Concept.theme_id, m.TriageDecision.lang)
    )
    for theme, lang, n in known.all():
        out[(theme, lang)][1] = n
    per_concept = (
        select(
            m.SrsCard.concept_id.label("cid"),
            m.SrsCard.lang.label("lang"),
            func.bool_and(
                (m.SrsCard.state == "review") & (m.SrsCard.stability >= MATURE_STABILITY)
            ).label("mature"),
        )
        .where(m.SrsCard.user_id == USER_ID)
        .group_by(m.SrsCard.concept_id, m.SrsCard.lang)
        .subquery()
    )
    mature = await session.execute(
        select(m.Concept.theme_id, per_concept.c.lang, func.count())
        .join(m.Concept, m.Concept.id == per_concept.c.cid)
        .where(per_concept.c.mature.is_(True))
        .group_by(m.Concept.theme_id, per_concept.c.lang)
    )
    for theme, lang, n in mature.all():
        out[(theme, lang)][2] = n
    return {k: (v[0], v[1], v[2]) for k, v in out.items()}


async def theme_summaries(
    session: AsyncSession, theme_ids: Sequence[str] | None = None
) -> list[ms.ThemeSummary]:
    q = select(m.Theme).order_by(m.Theme.ord, m.Theme.id)
    if theme_ids is not None:
        q = q.where(m.Theme.id.in_(theme_ids))
    themes = (await session.execute(q)).scalars().all()
    subs = (
        (await session.execute(select(m.Subtheme).order_by(m.Subtheme.theme_id, m.Subtheme.ord)))
        .scalars()
        .all()
    )
    counts = {
        (t, s): n
        for t, s, n in (
            await session.execute(
                select(m.Concept.theme_id, m.Concept.subtheme_id, func.count()).group_by(
                    m.Concept.theme_id, m.Concept.subtheme_id
                )
            )
        ).all()
    }
    prog = await progress_counts(session)
    out = []
    for t in themes:
        sub_infos = [
            ms.SubthemeInfo(id=s.id, title=s.title, count=counts.get((t.id, s.id), 0))
            for s in subs
            if s.theme_id == t.id
        ]
        out.append(
            ms.ThemeSummary(
                id=t.id, order=t.ord, emoji=t.emoji, title=t.title,  # type: ignore[arg-type]
                description_en=t.description_en, subthemes=sub_infos,
                concept_count=sum(i.count for i in sub_infos),
                progress={
                    lang: ms.ThemeProgress(
                        studied=(p := prog.get((t.id, lang), (0, 0, 0)))[0],
                        known=p[1], mature=p[2],
                    )
                    for lang in TARGETS
                },
            )
        )  # fmt: skip
    return out


async def pack_summaries(
    session: AsyncSession, pack_ids: Sequence[str] | None = None
) -> list[ms.Pack]:
    q = (
        select(m.Pack, func.count(m.ConceptPack.concept_id))
        .outerjoin(m.ConceptPack, m.ConceptPack.pack_id == m.Pack.id)
        .group_by(m.Pack.id)
        .order_by(m.Pack.ord, m.Pack.id)
    )
    if pack_ids is not None:
        q = q.where(m.Pack.id.in_(pack_ids))
    return [
        ms.Pack(
            id=p.id, order=p.ord, emoji=p.emoji, title_en=p.title_en,
            description_en=p.description_en, context=p.context,  # type: ignore[arg-type]
            concept_count=n,
        )
        for p, n in (await session.execute(q)).all()
    ]  # fmt: skip


def concept_id_query(
    *,
    theme: str | None = None,
    subtheme: str | None = None,
    pack: str | None = None,
    cefr: str | None = None,
    label: str | None = None,
    lang: str = "es",
) -> Select[Any]:
    """Concept ids in canonical order: theme, subtheme order, freq desc, id."""
    q = (
        select(m.Concept.id)
        .join(m.Theme, m.Theme.id == m.Concept.theme_id)
        .join(
            m.Subtheme,
            (m.Subtheme.theme_id == m.Concept.theme_id) & (m.Subtheme.id == m.Concept.subtheme_id),
        )
    )
    if theme:
        q = q.where(m.Concept.theme_id == theme)
    if subtheme:
        q = q.where(m.Concept.subtheme_id == subtheme)
    if cefr:
        q = q.where(m.Concept.cefr == cefr)
    if pack:
        q = q.where(
            m.Concept.id.in_(select(m.ConceptPack.concept_id).where(m.ConceptPack.pack_id == pack))
        )
    if label:
        q = q.join(m.Form, (m.Form.concept_id == m.Concept.id) & (m.Form.lang == lang)).where(
            m.Form.transfer_label == label
        )
    return q.order_by(m.Theme.ord, m.Subtheme.ord, m.Concept.freq.desc(), m.Concept.id)
