from __future__ import annotations

from collections import Counter, defaultdict
from datetime import UTC, datetime, timedelta

from sqlalchemy import Date, case, cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas import srs as ss
from app.schemas.common import TARGETS
from app.services import srs_queue, triage
from app.services.browse import MATURE_STABILITY
from app.services.clock import local_day_start, local_today
from app.settings import get_settings

USER_ID = 1


def streak_from_days(days: set, today) -> int:  # type: ignore[no-untyped-def]
    """Consecutive review days ending today (or yesterday if nothing yet today)."""
    cursor = today if today in days else today - timedelta(days=1)
    n = 0
    while cursor in days:
        n += 1
        cursor -= timedelta(days=1)
    return n


async def srs_stats(session: AsyncSession, lang: str, daily_new_limit: int) -> ss.Stats:
    now = datetime.now(UTC)
    today = local_today(now)
    day0, day1 = local_day_start(now), local_day_start(now, 1)
    c, r = m.SrsCard, m.SrsReview

    async def count(*where: object) -> int:
        return await session.scalar(select(func.count()).where(*where)) or 0  # type: ignore[arg-type]

    due_today = await count(c.user_id == USER_ID, c.state != "new", c.due < day1)
    new_today = await count(c.user_id == USER_ID, c.first_reviewed_at >= day0)
    reviews_today = await count(r.user_id == USER_ID, r.reviewed_at >= day0)

    local_date = cast(func.timezone(get_settings().timezone, r.reviewed_at), Date)
    per_day: Counter[str] = Counter()
    day_set = set()
    for day, n in (
        await session.execute(
            select(local_date, func.count())
            .where(r.user_id == USER_ID, r.reviewed_at >= now - timedelta(days=400))
            .group_by(local_date)
        )
    ).all():
        day_set.add(day)
        per_day[day.isoformat()] = n
    heatmap = [
        ss.HeatDay(date=(d := (today - timedelta(days=i)).isoformat()), count=per_day.get(d, 0))
        for i in range(119, -1, -1)
    ]

    ok, total = (
        await session.execute(
            select(
                func.count().filter(r.rating >= 2),
                func.count(),
            ).where(
                r.user_id == USER_ID,
                r.reviewed_at >= now - timedelta(days=30),
                r.state_before.in_(["review", "relearning"]),
            )
        )
    ).one()
    retention = round(ok / total, 3) if total else None

    by_lang = {t: dict(total=0, new=0, learning=0, review=0, mature=0) for t in TARGETS}
    rows = await session.execute(
        select(
            c.lang, c.state,
            func.count(),
            func.count().filter((c.state == "review") & (c.stability >= MATURE_STABILITY)),
        )
        .where(c.user_id == USER_ID)
        .group_by(c.lang, c.state)
    )  # fmt: skip
    for card_lang, state, n, mature in rows.all():
        if card_lang not in by_lang:
            continue
        by_lang[card_lang]["total"] += n
        key = "learning" if state == "relearning" else state
        by_lang[card_lang][key] += n
        by_lang[card_lang]["mature"] += mature

    forecast_counts: dict[int, int] = defaultdict(int)
    horizon = local_day_start(now, 14)
    day_idx = case(*[(c.due < local_day_start(now, i + 1), i) for i in range(14)], else_=14)
    for i, n in (
        await session.execute(
            select(day_idx, func.count())
            .where(c.user_id == USER_ID, c.state != "new", c.due < horizon)
            .group_by(day_idx)
        )
    ).all():
        forecast_counts[i] = n
    forecast = [
        ss.ForecastDay(date=(today + timedelta(days=i)).isoformat(), due=forecast_counts[i])
        for i in range(14)
    ]

    sel = await srs_queue.select_cards(session, lang, daily_new_limit)
    due_now, new_available = len(sel.due), len(sel.new)
    total_cards = await count(c.user_id == USER_ID, c.lang == lang)
    decisions = await triage.decision_counts(session, lang)
    triaged = sum(decisions.values())
    untriaged = await triage.remaining_count(session, lang)
    if total_cards == 0 and triaged == 0:
        state = "first_run"
    elif due_now + new_available > 0:
        state = "queue_ready"
    elif untriaged > 0:
        state = "triage_left"
    else:
        state = "all_clear"

    return ss.Stats(
        due_now=due_now, new_available=new_available, daily_new_limit=daily_new_limit,
        introduced_today=new_today, estimated_minutes=-(-(due_now + new_available) * 15 // 60),
        total_cards=total_cards, triaged_count=triaged, untriaged_remaining=untriaged,
        today_state=state,  # type: ignore[arg-type]
        due_today=due_today, new_today=new_today, reviews_today=reviews_today,
        streak_days=streak_from_days(day_set, today), retention30d=retention,
        by_lang={t: ss.LangStats(**v) for t, v in by_lang.items()},
        heatmap=heatmap, forecast=forecast,
    )  # fmt: skip


async def srs_summary(session: AsyncSession, lang: str, since: datetime | None) -> ss.Summary:
    now = datetime.now(UTC)
    since = since or local_day_start(now)
    if since.tzinfo is None:
        since = since.replace(tzinfo=UTC)
    c, r = m.SrsCard, m.SrsReview
    base = (r.user_id == USER_ID) & (r.reviewed_at >= since) & (c.lang == lang)
    ratings = dict(
        (
            await session.execute(
                select(r.rating, func.count())
                .join(c, c.id == r.card_id)
                .where(base)
                .group_by(r.rating)
            )
        ).all()
    )
    new_introduced = (
        await session.scalar(
            select(func.count()).where(
                c.user_id == USER_ID, c.lang == lang, c.first_reviewed_at >= since
            )
        )
        or 0
    )
    concept_ids = list(
        (
            await session.execute(
                select(c.concept_id).join(r, r.card_id == c.id).where(base).distinct()
            )
        )
        .scalars()
        .all()
    )
    mix = (
        await session.execute(
            select(r.interference_lang, c.concept_id, func.max(r.id))
            .join(c, c.id == r.card_id)
            .where(base, r.interference_lang.is_not(None))
            .group_by(r.interference_lang, c.concept_id)
            .order_by(func.max(r.id).desc())
        )
    ).all()
    lemmas: dict[tuple[str, str], str] = {}
    if mix:
        want = {x[1] for x in mix}
        for cid, fl, lemma in (
            await session.execute(
                select(m.Form.concept_id, m.Form.lang, m.Form.lemma).where(
                    m.Form.concept_id.in_(want)
                )
            )
        ).all():
            lemmas[(cid, fl)] = lemma
    interference = [
        ss.SummaryInterference(
            expected_lang=lang, given_lang=g, concept_id=cid,  # type: ignore[arg-type]
            expected=lemmas.get((cid, lang), ""), given=lemmas.get((cid, str(g)), ""),
        )
        for g, cid, _ in mix
    ]  # fmt: skip
    bridges: list[ss.ViaCount] = []
    rules: list[ss.RuleCount] = []
    if concept_ids:
        f = m.Form
        via = (
            await session.execute(
                select(f.transfer_via, func.count())
                .where(f.concept_id.in_(concept_ids), f.lang == lang, f.transfer_via.is_not(None))
                .group_by(f.transfer_via)
                .order_by(func.count().desc(), f.transfer_via)
                .limit(3)
            )
        ).all()
        bridges = [ss.ViaCount(via=v, count=n) for v, n in via]
        rr = (
            await session.execute(
                select(f.transfer_rule_id, m.SoundRule.title, func.count())
                .join(m.SoundRule, m.SoundRule.id == f.transfer_rule_id)
                .where(f.concept_id.in_(concept_ids), f.lang == lang)
                .group_by(f.transfer_rule_id, m.SoundRule.title)
                .order_by(func.count().desc(), f.transfer_rule_id)
                .limit(3)
            )
        ).all()
        rules = [ss.RuleCount(rule_id=i, title=t, count=n) for i, t, n in rr]
    return ss.Summary(
        since=since.isoformat(), reviewed=sum(ratings.values()),
        again=ratings.get(1, 0), hard=ratings.get(2, 0), good=ratings.get(3, 0),
        easy=ratings.get(4, 0), new_introduced=new_introduced,
        interference=interference, bridges=bridges, rules=rules,
    )  # fmt: skip
