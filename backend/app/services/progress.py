from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.db import models as m
from app.schemas import progress as ps
from app.schemas.common import TARGETS
from app.services.browse import progress_counts

USER_ID = 1
LABELS = ("free", "bridge", "new", "trap")


def pct(x: float) -> int:
    """Round half up (22.5 -> 23), so every screen shows the same integer."""
    return int(x + 0.5)


async def build_progress(session: AsyncSession) -> ps.Progress:
    total = await session.scalar(select(func.count()).select_from(m.Concept)) or 0
    label_counts: dict[str, dict[str, int]] = {t: {} for t in TARGETS}
    via_counts: dict[str, dict[str, int]] = {t: {} for t in TARGETS}
    for lang, label, via, cnt in (
        await session.execute(
            select(m.Form.lang, m.Form.transfer_label, m.Form.transfer_via, func.count())
            .where(m.Form.lang.in_(TARGETS))
            .group_by(m.Form.lang, m.Form.transfer_label, m.Form.transfer_via)
        )
    ).all():
        label = label or "new"
        label_counts[lang][label] = label_counts[lang].get(label, 0) + cnt
        if label in ("free", "bridge") and via:
            via_counts[lang][via] = via_counts[lang].get(via, 0) + cnt
    prog = await progress_counts(session)
    by_lang = {}
    for t in TARGETS:
        sums = [sum(v[i] for (_, lang), v in prog.items() if lang == t) for i in range(3)]
        lc = label_counts[t]
        raw = {k: (100 * lc.get(k, 0) / total if total else 0.0) for k in LABELS}
        by_lang[t] = ps.LangProgress(
            free_words_pct=pct(raw["free"]), free_words_pct_raw=round(raw["free"], 2),
            bridge_words_pct=pct(raw["bridge"]), bridge_words_pct_raw=round(raw["bridge"], 2),
            readable_pct=pct(raw["free"] + raw["bridge"]),
            new_words_pct=pct(raw["new"]), trap_words_pct=pct(raw["trap"]),
            counts=ps.LabelCounts(
                free=lc.get("free", 0), bridge=lc.get("bridge", 0), new=lc.get("new", 0),
                trap=lc.get("trap", 0), total=total,
            ),
            via_counts=dict(sorted(via_counts[t].items(), key=lambda kv: (-kv[1], kv[0]))),
            studied_count=sums[0], known_count=sums[1], mature_count=sums[2],
        )  # fmt: skip

    expected_f, given_f = aliased(m.Form), aliased(m.Form)
    n = func.count().label("n")
    rows = (
        await session.execute(
            select(
                m.SrsCard.lang, m.SrsReview.interference_lang, m.SrsCard.concept_id,
                expected_f.lemma, given_f.lemma, n,
            )
            .join(m.SrsCard, m.SrsCard.id == m.SrsReview.card_id)
            .join(
                expected_f,
                (expected_f.concept_id == m.SrsCard.concept_id)
                & (expected_f.lang == m.SrsCard.lang),
            )
            .join(
                given_f,
                (given_f.concept_id == m.SrsCard.concept_id)
                & (given_f.lang == m.SrsReview.interference_lang),
            )
            .where(m.SrsReview.user_id == USER_ID, m.SrsReview.interference_lang.is_not(None))
            .group_by(
                m.SrsCard.lang, m.SrsReview.interference_lang, m.SrsCard.concept_id,
                expected_f.lemma, given_f.lemma,
            )
            .order_by(n.desc(), m.SrsCard.concept_id)
            .limit(20)
        )
    ).all()  # fmt: skip
    interference = [
        ps.Interference(
            expected_lang=e_lang,
            given_lang=g_lang,
            concept_id=cid,  # type: ignore[arg-type]
            expected=exp,
            given=giv,
            count=cnt,
        )
        for e_lang, g_lang, cid, exp, giv, cnt in rows
    ]

    theme_totals = dict(
        (
            await session.execute(
                select(m.Concept.theme_id, func.count()).group_by(m.Concept.theme_id)
            )
        ).all()
    )
    themes = (await session.execute(select(m.Theme.id).order_by(m.Theme.ord))).scalars().all()
    by_theme = [
        ps.ThemeStudied(
            theme_id=tid,
            studied_pct={
                t: round(100 * prog.get((tid, t), (0, 0, 0))[0] / theme_totals[tid], 1)
                if theme_totals.get(tid)
                else 0.0
                for t in TARGETS
            },
        )
        for tid in themes
    ]
    return ps.Progress(by_lang=by_lang, interference=interference, by_theme=by_theme)
