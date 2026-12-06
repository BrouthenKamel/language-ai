from __future__ import annotations

from collections import Counter, defaultdict
from datetime import UTC, datetime, timedelta

from sqlalchemy import Date, case, cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas import srs as ss
from app.schemas.common import TARGETS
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


async def srs_stats(session: AsyncSession) -> ss.Stats:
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
    for lang, state, n, mature in rows.all():
        if lang not in by_lang:
            continue
        by_lang[lang]["total"] += n
        key = "learning" if state == "relearning" else state
        by_lang[lang][key] += n
        by_lang[lang]["mature"] += mature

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

    return ss.Stats(
        due_today=due_today, new_today=new_today, reviews_today=reviews_today,
        streak_days=streak_from_days(day_set, today), retention30d=retention,
        by_lang={t: ss.LangStats(**v) for t, v in by_lang.items()},
        heatmap=heatmap, forecast=forecast,
    )  # fmt: skip
