from __future__ import annotations

from typing import Literal

from app.schemas.common import CamelModel, Lang


class AudioOut(CamelModel):
    url: str | None
    text: str
    lang: Lang
    cached: bool
    reason: Literal["budget", "quota", "disabled", "error", "not_cached"] | None = None
