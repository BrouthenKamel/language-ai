from __future__ import annotations

from typing import Literal

from pydantic import Field

from app.schemas.common import CamelModel, Lang, Target
from app.schemas.concept import FalseFriend


class RuleBlock(CamelModel):
    index: int
    position: int
    size: int


class StemSplit(CamelModel):
    source_stem: str
    source_tail: str
    answer_stem: str
    answer_tail: str


class DecoderItem(CamelModel):
    rule_id: str
    rule_title: str
    explanation_md: str
    from_lang: Lang
    source: str
    gloss_en: str
    answer: str
    options: list[str]
    option_kinds: list[
        Literal["answer", "sibling", "half_rule", "wrong_rule", "accent", "unchanged"]
    ] = Field(default_factory=list)
    unlock_count: int = 0
    block: RuleBlock | None = None
    split: StemSplit | None = None


class DecoderList(CamelModel):
    items: list[DecoderItem]


class MinefieldItem(CamelModel):
    false_friend: FalseFriend
    sentence: str
    is_trap: bool


class MinefieldList(CamelModel):
    items: list[MinefieldItem]


class Span(CamelModel):
    start: int
    end: int


class SpotItem(CamelModel):
    example_id: str
    concept_id: str
    lang: Target
    text: str
    options: list[Target]
    tell: str
    tell_span: Span | None = None


class SpotList(CamelModel):
    items: list[SpotItem]


class ContrastOption(CamelModel):
    lang: Target
    lemma: str
    article: str | None
    display: str


class ContrastItem(CamelModel):
    concept_id: str
    gloss_en: str
    emoji: str | None
    options: list[ContrastOption]
    answer_lang: Target
    note: str | None
    source: Literal["interference", "divergent"]


class ContrastList(CamelModel):
    unlocked: bool
    items: list[ContrastItem]
