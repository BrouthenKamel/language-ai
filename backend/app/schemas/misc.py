from __future__ import annotations

from typing import Literal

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


class RuleDetail(RuleOut):
    concepts: list[ConceptSummary]


class RuleList(CamelModel):
    items: list[RuleOut]


class FalseFriendList(CamelModel):
    items: list[FalseFriend]


class LoanItem(CamelModel):
    concept: ConceptSummary
    etymology: Etymology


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


class TriageIn(CamelModel):
    concept_id: str
    lang: Target
    verdict: Literal["known", "learn"]


class FlagIn(CamelModel):
    target_type: Literal["concept", "example", "scenario", "false_friend", "rule"]
    target_id: str
    message: str


class FlagOut(CamelModel):
    id: int
