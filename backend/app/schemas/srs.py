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


class Queue(CamelModel):
    items: list[QueueItem]
    due_count: int
    new_count: int


class CheckIn(CamelModel):
    card_id: int
    answer: str = Field(max_length=300)


class SiblingHit(CamelModel):
    lang: Target
    form: str


class CheckOut(CamelModel):
    verdict: Literal["exact", "accent", "close", "wrong", "sibling"]
    expected: str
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
    new_today: int
    reviews_today: int
    streak_days: int
    retention30d: float | None = Field(alias="retention30d")
    by_lang: dict[Target, LangStats]
    heatmap: list[HeatDay]
    forecast: list[ForecastDay]
