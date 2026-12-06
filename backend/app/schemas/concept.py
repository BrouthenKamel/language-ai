from __future__ import annotations

from typing import Literal

from pydantic import Field

from app.schemas.common import CamelModel, Gender, Lang, Register, Target, TransferLabel


class Transfer(CamelModel):
    score: int
    label: TransferLabel
    via: Lang | None = None
    via_word: str | None = None
    rule_id: str | None = None


class FormLite(CamelModel):
    lemma: str
    gender: Gender | None = None
    article: str | None = None


class Form(FormLite):
    plural: str | None = None
    ipa: str | None = None
    register: Register = "neutral"
    alt: list[str] = Field(default_factory=list)
    vocalized: str | None = None
    note: str | None = None


class CardStateLite(CamelModel):
    state: Literal["new", "learning", "review", "relearning"]
    due: str


class ConceptSummary(CamelModel):
    id: str
    theme: str
    subtheme: str
    pos: str
    cefr: str
    freq: int
    emoji: str | None
    gloss_en: str
    packs: list[str]
    forms: dict[Lang, FormLite]
    transfer: dict[Target, Transfer]
    study: dict[Target, CardStateLite | None]
    triaged: dict[Target, Literal["known", "learn"] | None]


class Etymology(CamelModel):
    langs: list[Lang]
    source_lang: str
    form: str
    form_native: str | None = None
    gloss: str | None = None
    note: str | None = None
    confidence: Literal["high", "medium", "low"]


class Link(CamelModel):
    a: Lang
    b: Lang
    type: Literal["cognate", "partial_cognate", "loan", "false_friend", "calque", "divergent"]
    note: str | None = None


class Highlight(CamelModel):
    start: int
    end: int


class Example(CamelModel):
    id: str
    register: Register
    text: dict[Lang, str]
    highlight: dict[Target, Highlight]


class RuleMatch(CamelModel):
    rule_id: str
    title: str
    from_lang: Lang
    to_lang: Lang
    source: str
    target: str


class FalseFriend(CamelModel):
    id: str
    word: str
    lang: Target
    real_meaning_en: str
    looks_like: str
    looks_like_lang: Lang
    looks_like_meaning_en: str
    say_instead: str
    explanation_en: str
    trap_sentence: str
    correct_sentence: str
    severity: Literal[1, 2, 3]


class Siblings(CamelModel):
    prev: str | None = None
    next: str | None = None


class ConceptDetail(ConceptSummary):
    forms: dict[Lang, Form]  # type: ignore[assignment]
    note: str | None = None
    etymology: list[Etymology]
    links: list[Link]
    examples: list[Example]
    rule_matches: list[RuleMatch]
    false_friends: list[FalseFriend]
    siblings: Siblings


class ConceptList(CamelModel):
    items: list[ConceptSummary]
    total: int


class ScenarioRef(CamelModel):
    id: str
    title_en: str
    emoji: str
    context: str
    cefr: str


class ConceptScenarios(CamelModel):
    items: list[ScenarioRef]


class ParallelForm(FormLite):
    ipa: str | None = None
    vocalized: str | None = None


class ParallelLink(CamelModel):
    a: Lang
    b: Lang
    type: Literal["cognate", "partial_cognate", "loan", "false_friend", "calque", "divergent"]


class ParallelRow(CamelModel):
    id: str
    theme: str
    subtheme: str
    pos: str
    emoji: str | None
    gloss_en: str
    forms: dict[Lang, ParallelForm]
    links: list[ParallelLink]
    false_friend_langs: list[Target]
    arabic_loan: bool
    targets_diverge: bool


class ParallelList(CamelModel):
    items: list[ParallelRow]
    total: int
