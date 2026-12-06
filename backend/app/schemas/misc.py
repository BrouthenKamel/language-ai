from __future__ import annotations

from typing import Literal

from pydantic import Field

from app.schemas.common import CamelModel, Lang, Target
from app.schemas.concept import ConceptSummary, Etymology, FalseFriend


class SearchHit(CamelModel):
    concept_id: str
    lang: Lang
    matched: str
    gloss_en: str
    emoji: str | None
    theme: str


class SearchResult(CamelModel):
    items: list[SearchHit]


class RuleExampleOut(CamelModel):
    source: str
    target: str
    gloss_en: str
    exception: bool


class RuleExampleLite(CamelModel):
    source: str
    target: str
    gloss_en: str


class RuleOut(CamelModel):
    id: str
    title: str
    from_lang: Lang
    to_lang: Lang
    category: str
    reliability: Literal["high", "medium", "low"]
    explanation_md: str
    examples: list[RuleExampleOut]
    coverage: int
    example: RuleExampleLite | None = None


class RuleDetail(RuleOut):
    concepts: list[ConceptSummary]


class RuleList(CamelModel):
    items: list[RuleOut]


class FalseFriendList(CamelModel):
    items: list[FalseFriend]


class LoanItem(CamelModel):
    concept: ConceptSummary
    etymology: Etymology
    etymologies: list[Etymology] = Field(default_factory=list)
    kept: dict[Target, bool] = Field(default_factory=dict)
    kept_langs: list[Target] = Field(default_factory=list)
    also_in: list[ConceptSummary] = Field(default_factory=list)


class LoanList(CamelModel):
    items: list[LoanItem]


class DivergenceItem(CamelModel):
    concept: ConceptSummary
    note: str | None


class DivergenceList(CamelModel):
    items: list[DivergenceItem]


class TriageNext(CamelModel):
    items: list[ConceptSummary]
    remaining: int
    total: int = 0
    known_count: int = 0
    learn_count: int = 0
    remaining_by_label: dict[str, int] = Field(default_factory=dict)


class TriageIn(CamelModel):
    concept_id: str
    lang: Target
    verdict: Literal["known", "learn"]


class FlagIn(CamelModel):
    target_type: Literal["concept", "example", "scenario", "false_friend", "rule", "general"]
    target_id: str
    message: str


class FlagOut(CamelModel):
    id: int
