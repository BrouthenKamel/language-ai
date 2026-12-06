"""'Today' is defined in the configured timezone (Europe/Madrid by default)."""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from app.settings import get_settings


def tz() -> ZoneInfo:
    return ZoneInfo(get_settings().timezone)


def local_today(now: datetime | None = None) -> date:
    return (now or datetime.now(UTC)).astimezone(tz()).date()


def local_day_start(now: datetime | None = None, offset_days: int = 0) -> datetime:
    d = local_today(now) + timedelta(days=offset_days)
    return datetime.combine(d, time.min, tzinfo=tz())
