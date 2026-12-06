from __future__ import annotations

from typing import Literal

from app.schemas.common import CamelModel, Lang, Target
from app.schemas.concept import ConceptSummary


class SubthemeInfo(CamelModel):
    id: str
    title: str
    count: int


class ThemeProgress(CamelModel):
    studied: int
    known: int
    mature: int


class ThemeSummary(CamelModel):
    id: str
    order: int
    emoji: str
    title: dict[Lang, str]
    description_en: str
    subthemes: list[SubthemeInfo]
    concept_count: int
    progress: dict[Target, ThemeProgress]


class Pack(CamelModel):
    id: str
    order: int
    emoji: str
    title_en: str
    description_en: str
    context: Literal["es", "ca", "it", "all"]
    concept_count: int


class Counts(CamelModel):
    concepts: int
    examples: int
    scenarios: int
    rules: int
    false_friends: int


class TtsInfo(CamelModel):
    provider: Literal["elevenlabs", "none"]
    monthly_budget: int
    used_this_month: int


class Meta(CamelModel):
    themes: list[ThemeSummary]
    packs: list[Pack]
    counts: Counts
    tts: TtsInfo


class ContentCounts(CamelModel):
    concepts: int
    scenarios: int


class Health(CamelModel):
    status: str
    db: bool
    content: ContentCounts


class ThemeDetail(CamelModel):
    theme: ThemeSummary
    concepts: list[ConceptSummary]


class PackDetail(CamelModel):
    pack: Pack
    concepts: list[ConceptSummary]
