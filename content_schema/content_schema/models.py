"""Canonical content contract for Pont.

Every JSON file under ``content/`` must validate against these models. The same
models are imported by the backend loader, so the content pipeline and the
database can never drift apart.
"""

from __future__ import annotations

import re
from enum import StrEnum
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

SCHEMA_VERSION = 1


class Lang(StrEnum):
    en = "en"
    fr = "fr"
    ar = "ar"
    es = "es"
    ca = "ca"
    it = "it"


KNOWN_LANGS: tuple[Lang, ...] = (Lang.en, Lang.fr, Lang.ar)
TARGET_LANGS: tuple[Lang, ...] = (Lang.es, Lang.ca, Lang.it)
ALL_LANGS: tuple[Lang, ...] = KNOWN_LANGS + TARGET_LANGS


class Pos(StrEnum):
    noun = "noun"
    verb = "verb"
    adj = "adj"
    adv = "adv"
    pron = "pron"
    prep = "prep"
    conj = "conj"
    num = "num"
    interj = "interj"
    det = "det"
    phrase = "phrase"  # multi-word fixed expression / chunk ("¿me pone...?")


class Cefr(StrEnum):
    A1 = "A1"
    A2 = "A2"
    B1 = "B1"
    B2 = "B2"


class Gender(StrEnum):
    m = "m"
    f = "f"
    mf = "mf"  # same form for both (estudiante, giovane)


class Register(StrEnum):
    formal = "formal"
    neutral = "neutral"
    informal = "informal"
    slang = "slang"


class LinkType(StrEnum):
    cognate = "cognate"  # same root, near-identical meaning and recognisable form
    partial_cognate = "partial_cognate"  # same root, form or meaning partly diverges
    loan = "loan"  # borrowed from the other language (e.g. es aceite <- ar az-zayt)
    false_friend = "false_friend"  # looks alike, means something else
    calque = "calque"  # structure copied (fr gratte-ciel / es rascacielos)
    divergent = "divergent"  # siblings chose different roots (es aceite vs ca oli) — the
    # transfer hint is "don't expect a match here"


class Confidence(StrEnum):
    high = "high"
    medium = "medium"
    low = "low"


class Strict(BaseModel):
    model_config = ConfigDict(
        extra="forbid", str_strip_whitespace=True, frozen=True, populate_by_name=True
    )


Slug = Annotated[str, Field(pattern=r"^[a-z0-9]+(?:_[a-z0-9]+)*$", max_length=60)]
ConceptId = Annotated[
    str, Field(pattern=r"^[a-z0-9]+(?:_[a-z0-9]+)*\.[a-z0-9]+(?:_[a-z0-9]+)*$", max_length=90)
]


class Form(Strict):
    """One language's realisation of a concept."""

    lemma: str = Field(min_length=1, max_length=120)
    gender: Gender | None = None
    article: str | None = Field(default=None, max_length=8)  # el / la / l' / il / lo / le / la
    plural: str | None = Field(default=None, max_length=120)
    ipa: str | None = Field(default=None, max_length=160)  # broad IPA, no slashes
    reg: Register = Field(default=Register.neutral, alias="register")
    alt: list[str] = Field(default_factory=list, max_length=6)  # accepted synonyms/variants
    vocalized: str | None = Field(default=None, max_length=160)  # Arabic with harakat
    note: str | None = Field(default=None, max_length=280)  # short usage note in English

    @field_validator("ipa")
    @classmethod
    def _no_slashes(cls, v: str | None) -> str | None:
        if v is not None and (v.startswith("/") or v.startswith("[")):
            raise ValueError("IPA must be given without surrounding slashes/brackets")
        return v


class Etymology(Strict):
    langs: list[Lang] = Field(min_length=1)  # which forms of this concept descend from it
    source_lang: Annotated[str, Field(pattern=r"^(la|ar|grc|germ|fr|en|it|es|ca|oc|other)$")]
    form: str = Field(min_length=1, max_length=80)  # etymon, romanised if needed (az-zayt)
    form_native: str | None = Field(default=None, max_length=80)  # e.g. Arabic script الزيت
    gloss: str | None = Field(default=None, max_length=120)
    note: str | None = Field(default=None, max_length=280)
    confidence: Confidence = Confidence.high


class Link(Strict):
    """A typed transfer link between two forms *of the same concept*."""

    a: Lang
    b: Lang
    type: LinkType
    note: str | None = Field(default=None, max_length=280)

    @model_validator(mode="after")
    def _distinct(self) -> Link:
        if self.a == self.b:
            raise ValueError("link endpoints must be different languages")
        return self


class Example(Strict):
    reg: Register = Field(default=Register.neutral, alias="register")
    text: dict[Lang, str]

    @field_validator("text")
    @classmethod
    def _complete(cls, v: dict[Lang, str]) -> dict[Lang, str]:
        missing = [lang.value for lang in ALL_LANGS if not v.get(lang, "").strip()]
        if missing:
            raise ValueError(f"example missing languages: {missing}")
        for lang in TARGET_LANGS:
            if len(HIGHLIGHT_RE.findall(v[lang])) != 1:
                raise ValueError(
                    f"example[{lang.value}] must contain exactly one [bracketed] highlight: "
                    f"{v[lang]!r}"
                )
        return v


HIGHLIGHT_RE = re.compile(r"\[([^\[\]]+)\]")


class Concept(Strict):
    id: ConceptId
    subtheme: Slug
    pos: Pos
    cefr: Cefr
    freq: int = Field(ge=1, le=5)  # 5 = must-know in week one, 1 = nice to have
    emoji: str | None = Field(default=None, max_length=16)
    gloss_en: str = Field(min_length=1, max_length=160)
    packs: list[Slug] = Field(default_factory=list)
    note: str | None = Field(default=None, max_length=500)  # cultural / usage note (English)
    forms: dict[Lang, Form]
    etymology: list[Etymology] = Field(default_factory=list)
    links: list[Link] = Field(default_factory=list)
    examples: list[Example] = Field(min_length=1, max_length=4)

    @field_validator("forms")
    @classmethod
    def _all_langs(cls, v: dict[Lang, Form]) -> dict[Lang, Form]:
        missing = [lang.value for lang in ALL_LANGS if lang not in v]
        if missing:
            raise ValueError(f"forms missing languages: {missing}")
        return v

    @model_validator(mode="after")
    def _grammar(self) -> Concept:
        for lang in TARGET_LANGS:
            f = self.forms[lang]
            if not f.ipa:
                raise ValueError(f"{self.id}: forms.{lang.value}.ipa is required for targets")
            if self.pos == Pos.noun and f.gender is None:
                raise ValueError(f"{self.id}: forms.{lang.value}.gender required for nouns")
            if self.pos == Pos.noun and not f.article:
                raise ValueError(f"{self.id}: forms.{lang.value}.article required for nouns")
        if self.pos == Pos.noun and self.forms[Lang.fr].gender is None:
            raise ValueError(f"{self.id}: forms.fr.gender required for nouns")
        if not self.forms[Lang.ar].vocalized:
            raise ValueError(f"{self.id}: forms.ar.vocalized (with harakat) is required")
        theme = self.id.split(".", 1)[0]
        if not theme:
            raise ValueError("concept id must be '<theme>.<slug>'")
        return self


class ConceptFile(Strict):
    schema_version: int = SCHEMA_VERSION
    theme: Slug
    concepts: list[Concept] = Field(min_length=1)

    @model_validator(mode="after")
    def _ids_match_theme(self) -> ConceptFile:
        for c in self.concepts:
            if not c.id.startswith(self.theme + "."):
                raise ValueError(f"concept {c.id} does not belong to theme {self.theme}")
        return self


# ---------------------------------------------------------------- themes & packs


class Theme(Strict):
    id: Slug
    title: dict[Lang, str]  # localised titles (all 6)
    emoji: str
    description_en: str
    order: int
    subthemes: list[Slug] = Field(min_length=1)
    subtheme_titles: dict[str, str] = Field(default_factory=dict)  # slug -> English title


class Pack(Strict):
    id: Slug
    title_en: str
    emoji: str
    description_en: str
    context: Annotated[str, Field(pattern=r"^(es|ca|it|all)$")]  # where it's most relevant
    order: int


class ThemesFile(Strict):
    schema_version: int = SCHEMA_VERSION
    themes: list[Theme]
    packs: list[Pack]


# ---------------------------------------------------------------- sound rules


class RuleExample(Strict):
    source: str  # word in from_lang
    target: str  # word in to_lang
    gloss_en: str
    exception: bool = False  # True when the rule does NOT produce target (shown as a trap)


class SoundRule(Strict):
    id: Slug
    title: str = Field(max_length=120)  # "French -eau ↔ Italian -ello"
    from_lang: Lang
    to_lang: Lang
    pattern: str  # Python regex applied to the lowercase source lemma
    replacement: str  # re.sub replacement
    explanation_md: str = Field(max_length=1200)
    reliability: Confidence
    category: Annotated[str, Field(pattern=r"^(suffix|prefix|vowel|consonant|cluster|spelling)$")]
    examples: list[RuleExample] = Field(min_length=4)

    @field_validator("pattern")
    @classmethod
    def _compiles(cls, v: str) -> str:
        re.compile(v)
        return v

    def apply(self, word: str) -> str:
        return re.sub(self.pattern, self.replacement, word.lower())


class RulesFile(Strict):
    schema_version: int = SCHEMA_VERSION
    rules: list[SoundRule]


# ---------------------------------------------------------------- false friends


class FalseFriend(Strict):
    id: Slug
    word: str  # the trap word in a target language
    lang: Lang  # target language of the trap word (es|ca|it)
    real_meaning_en: str
    looks_like: str  # the word it is confused with
    looks_like_lang: Lang  # en|fr|ar|es|ca|it  (sibling traps allowed!)
    looks_like_meaning_en: str
    say_instead: str  # how to express the looks-like meaning in `lang`
    explanation_en: str = Field(max_length=500)
    trap_sentence: str  # a sentence in `lang` that MISUSES `word` (the minefield item)
    correct_sentence: str  # the corrected sentence
    severity: Annotated[int, Field(ge=1, le=3)]  # 3 = embarrassing/serious

    @model_validator(mode="after")
    def _target(self) -> FalseFriend:
        if self.lang not in TARGET_LANGS:
            raise ValueError("false friend `lang` must be a target language")
        if self.looks_like_lang == self.lang:
            raise ValueError("looks_like_lang must differ from lang")
        return self


class FalseFriendsFile(Strict):
    schema_version: int = SCHEMA_VERSION
    false_friends: list[FalseFriend]


# ---------------------------------------------------------------- scenarios


class ChoiceQuality(StrEnum):
    best = "best"
    ok = "ok"
    wrong = "wrong"


class Choice(Strict):
    text: dict[Lang, str]  # keyed by each of scenario.langs
    en: str  # English meaning of the choice
    next: Slug
    quality: ChoiceQuality
    feedback_en: str = Field(max_length=400)


class Node(Strict):
    id: Slug
    speaker: Annotated[str, Field(pattern=r"^(npc|narrator)$")]
    text: dict[Lang, str]  # keyed by each of scenario.langs
    en: str  # English translation of the line
    choices: list[Choice] = Field(default_factory=list, max_length=4)  # empty = terminal
    outcome: Annotated[str | None, Field(pattern=r"^(success|partial|fail)$")] = None


class KeyPhrase(Strict):
    text: dict[Lang, str]
    en: str


class Scenario(Strict):
    schema_version: int = SCHEMA_VERSION
    id: Slug
    title_en: str
    emoji: str
    context: Annotated[str, Field(pattern=r"^(spain|barcelona|italy)$")]
    langs: list[Lang] = Field(min_length=1, max_length=2)  # target langs the script exists in
    theme: Slug
    cefr: Cefr
    npc_role_en: str  # "Civil servant at the Oficina de Extranjería"
    npc_voice: Annotated[str, Field(pattern=r"^(female|male)$")] = "female"
    setting_en: str = Field(max_length=600)
    goal_en: str = Field(max_length=300)
    culture_note_en: str = Field(max_length=800)
    key_phrases: list[KeyPhrase] = Field(min_length=4, max_length=14)
    start: Slug
    nodes: list[Node] = Field(min_length=4)

    @model_validator(mode="after")
    def _graph(self) -> Scenario:
        langs = set(self.langs)
        if not langs <= set(TARGET_LANGS):
            raise ValueError("scenario langs must be target languages")
        ids = {n.id for n in self.nodes}
        if len(ids) != len(self.nodes):
            raise ValueError("duplicate node ids")
        if self.start not in ids:
            raise ValueError("start node missing")
        for n in self.nodes:
            if set(n.text) != langs:
                raise ValueError(f"node {n.id}: text keys must equal scenario langs")
            if not n.choices and n.outcome is None:
                raise ValueError(f"terminal node {n.id} needs an outcome")
            for c in n.choices:
                if c.next not in ids:
                    raise ValueError(f"node {n.id}: choice points to missing node {c.next}")
                if set(c.text) != langs:
                    raise ValueError(f"node {n.id}: choice text keys must equal scenario langs")
        for kp in self.key_phrases:
            if set(kp.text) != langs:
                raise ValueError("key phrase text keys must equal scenario langs")
        # reachability + every path terminates
        by_id = {n.id: n for n in self.nodes}
        seen: set[str] = set()
        stack = [self.start]
        while stack:
            nid = stack.pop()
            if nid in seen:
                continue
            seen.add(nid)
            stack.extend(c.next for c in by_id[nid].choices)
        unreachable = ids - seen
        if unreachable:
            raise ValueError(f"unreachable nodes: {sorted(unreachable)}")
        if not any(n.outcome == "success" for n in self.nodes):
            raise ValueError("scenario needs at least one success ending")
        return self
