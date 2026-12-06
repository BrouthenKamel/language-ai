from __future__ import annotations

from typing import Literal

from pydantic import Field

from app.schemas.common import CamelModel, CardKind, Target
from app.schemas.concept import ConceptDetail


class CardsIn(CamelModel):
    concept_ids: list[str] = Field(min_length=1, max_length=500)
    lang: Target


class CardsOut(CamelModel):
    created: int


class QueueItem(CamelModel):
    card_id: int
    kind: CardKind
    lang: Target
    state: str
    concept: ConceptDetail
    intervals: dict[str, int] = Field(default_factory=dict)


class Queue(CamelModel):
    items: list[QueueItem]
    due_count: int
    new_count: int
    due_now: int = 0
    new_available: int = 0


class CheckIn(CamelModel):
    card_id: int
    answer: str = Field(max_length=300)


class SiblingHit(CamelModel):
    lang: Target
    form: str
    article: str | None = None
    display: str = ""
    note: str | None = None


class CheckOut(CamelModel):
    verdict: Literal["exact", "accent", "close", "wrong", "sibling"]
    expected: str
    expected_lemma: str = ""
    expected_article: str | None = None
    accepted: list[str]
    sibling: SiblingHit | None
    suggested_rating: Literal[1, 2, 3, 4]


class ReviewIn(CamelModel):
    card_id: int
    rating: Literal[1, 2, 3, 4]
    duration_ms: int = Field(default=0, ge=0)
    answer: str | None = Field(default=None, max_length=300)
    interference_lang: Target | None = None


class ReviewOut(CamelModel):
    card_id: int
    due: str
    interval_days: float
    state: str


class LangStats(CamelModel):
    total: int
    new: int
    learning: int
    review: int
    mature: int


class HeatDay(CamelModel):
    date: str
    count: int


class ForecastDay(CamelModel):
    date: str
    due: int


class Stats(CamelModel):
    due_today: int
    due_now: int = 0
    new_available: int = 0
    daily_new_limit: int = 0
    introduced_today: int = 0
    estimated_minutes: int = 0
    total_cards: int = 0
    triaged_count: int = 0
    untriaged_remaining: int = 0
    today_state: Literal["first_run", "queue_ready", "triage_left", "all_clear"] = "first_run"
    new_today: int
    reviews_today: int
    streak_days: int
    retention30d: float | None = Field(alias="retention30d")
    by_lang: dict[Target, LangStats]
    heatmap: list[HeatDay]
    forecast: list[ForecastDay]


class SummaryInterference(CamelModel):
    expected_lang: Target
    given_lang: Target
    concept_id: str
    expected: str
    given: str


class ViaCount(CamelModel):
    via: str
    count: int


class RuleCount(CamelModel):
    rule_id: str
    title: str
    count: int


class Summary(CamelModel):
    since: str
    reviewed: int
    again: int
    hard: int
    good: int
    easy: int
    new_introduced: int
    interference: list[SummaryInterference]
    bridges: list[ViaCount]
    rules: list[RuleCount]
