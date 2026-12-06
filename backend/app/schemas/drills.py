from __future__ import annotations

from app.schemas.common import CamelModel, Lang, Target
from app.schemas.concept import FalseFriend


class DecoderItem(CamelModel):
    rule_id: str
    rule_title: str
    explanation_md: str
    from_lang: Lang
    source: str
    gloss_en: str
    answer: str
    options: list[str]


class DecoderList(CamelModel):
    items: list[DecoderItem]


class MinefieldItem(CamelModel):
    false_friend: FalseFriend
    sentence: str
    is_trap: bool


class MinefieldList(CamelModel):
    items: list[MinefieldItem]


class SpotItem(CamelModel):
    example_id: str
    concept_id: str
    lang: Target
    text: str
    options: list[Target]
    tell: str


class SpotList(CamelModel):
    items: list[SpotItem]
