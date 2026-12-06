from __future__ import annotations

from app.schemas.common import CamelModel, Target


class LangProgress(CamelModel):
    free_words_pct: float
    known_count: int
    studied_count: int
    mature_count: int


class Interference(CamelModel):
    expected_lang: Target
    given_lang: Target
    concept_id: str
    expected: str
    given: str
    count: int


class ThemeStudied(CamelModel):
    theme_id: str
    studied_pct: dict[Target, float]


class Progress(CamelModel):
    by_lang: dict[Target, LangProgress]
    interference: list[Interference]
    by_theme: list[ThemeStudied]
