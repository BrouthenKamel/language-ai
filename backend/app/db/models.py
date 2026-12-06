"""SQLAlchemy 2 models.

Content tables (theme .. scenario, rule_concept) are owned by the seeder and rebuilt from
``content/`` on every ``seed``. User tables (app_user .. content_flag) are never touched by
the seeder; they reference ``concept`` by string id with ON DELETE CASCADE so vanished
content cleans up its own study state.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import (
    ARRAY,
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

TZ = DateTime(timezone=True)


# ---------------------------------------------------------------- content


class Theme(Base):
    __tablename__ = "theme"

    id: Mapped[str] = mapped_column(String(60), primary_key=True)
    ord: Mapped[int] = mapped_column(Integer)
    emoji: Mapped[str] = mapped_column(String(16))
    title: Mapped[dict[str, str]] = mapped_column(JSONB)
    description_en: Mapped[str] = mapped_column(Text)

    subthemes: Mapped[list[Subtheme]] = relationship(
        order_by="Subtheme.ord", viewonly=True, lazy="raise"
    )


class Subtheme(Base):
    __tablename__ = "subtheme"

    theme_id: Mapped[str] = mapped_column(
        ForeignKey("theme.id", ondelete="CASCADE"), primary_key=True
    )
    id: Mapped[str] = mapped_column(String(60), primary_key=True)
    ord: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(120))


class Pack(Base):
    __tablename__ = "pack"

    id: Mapped[str] = mapped_column(String(60), primary_key=True)
    ord: Mapped[int] = mapped_column(Integer)
    emoji: Mapped[str] = mapped_column(String(16))
    title_en: Mapped[str] = mapped_column(String(120))
    description_en: Mapped[str] = mapped_column(Text)
    context: Mapped[str] = mapped_column(String(8))


class Concept(Base):
    __tablename__ = "concept"
    __table_args__ = (
        ForeignKeyConstraint(
            ["theme_id", "subtheme_id"],
            ["subtheme.theme_id", "subtheme.id"],
            ondelete="CASCADE",
        ),
        Index("ix_concept_browse", "theme_id", "subtheme_id", text("freq DESC"), "id"),
        Index("ix_concept_cefr", "cefr"),
        Index(
            "ix_concept_gloss_trgm",
            "gloss_norm",
            postgresql_using="gin",
            postgresql_ops={"gloss_norm": "gin_trgm_ops"},
        ),
    )

    id: Mapped[str] = mapped_column(String(90), primary_key=True)
    theme_id: Mapped[str] = mapped_column(String(60))
    subtheme_id: Mapped[str] = mapped_column(String(60))
    pos: Mapped[str] = mapped_column(String(12))
    cefr: Mapped[str] = mapped_column(String(2))
    freq: Mapped[int] = mapped_column(SmallInteger)
    emoji: Mapped[str | None] = mapped_column(String(16))
    gloss_en: Mapped[str] = mapped_column(String(160))
    gloss_norm: Mapped[str] = mapped_column(String(200))
    note: Mapped[str | None] = mapped_column(Text)

    forms: Mapped[list[Form]] = relationship(
        back_populates="concept", lazy="raise", cascade="all, delete-orphan"
    )
    etymologies: Mapped[list[Etymology]] = relationship(
        order_by="Etymology.position", lazy="raise", cascade="all, delete-orphan"
    )
    links: Mapped[list[Link]] = relationship(
        order_by="Link.position", lazy="raise", cascade="all, delete-orphan"
    )
    examples: Mapped[list[Example]] = relationship(
        order_by="Example.idx", lazy="raise", cascade="all, delete-orphan"
    )
    pack_links: Mapped[list[ConceptPack]] = relationship(lazy="raise", cascade="all, delete-orphan")


class ConceptPack(Base):
    __tablename__ = "concept_pack"
    __table_args__ = (Index("ix_concept_pack_pack", "pack_id"),)

    concept_id: Mapped[str] = mapped_column(
        ForeignKey("concept.id", ondelete="CASCADE"), primary_key=True
    )
    pack_id: Mapped[str] = mapped_column(
        ForeignKey("pack.id", ondelete="CASCADE"), primary_key=True
    )


class Form(Base):
    __tablename__ = "form"
    __table_args__ = (
        Index("ix_form_lang_label", "lang", "transfer_label"),
        Index("ix_form_lang_score", "lang", text("transfer_score DESC")),
        Index(
            "ix_form_search_trgm",
            "search_norm",
            postgresql_using="gin",
            postgresql_ops={"search_norm": "gin_trgm_ops"},
        ),
    )

    concept_id: Mapped[str] = mapped_column(
        ForeignKey("concept.id", ondelete="CASCADE"), primary_key=True
    )
    lang: Mapped[str] = mapped_column(String(2), primary_key=True)
    lemma: Mapped[str] = mapped_column(String(120))
    gender: Mapped[str | None] = mapped_column(String(2))
    article: Mapped[str | None] = mapped_column(String(8))
    plural: Mapped[str | None] = mapped_column(String(120))
    ipa: Mapped[str | None] = mapped_column(String(160))
    register: Mapped[str] = mapped_column(String(10), server_default="neutral")
    alt: Mapped[list[str]] = mapped_column(
        ARRAY(Text), server_default=text("'{}'::text[]"), default=list
    )
    vocalized: Mapped[str | None] = mapped_column(String(160))
    note: Mapped[str | None] = mapped_column(String(280))
    transfer_score: Mapped[int | None] = mapped_column(SmallInteger)
    transfer_label: Mapped[str | None] = mapped_column(String(8))
    transfer_via: Mapped[str | None] = mapped_column(String(2))
    transfer_via_word: Mapped[str | None] = mapped_column(String(120))
    transfer_rule_id: Mapped[str | None] = mapped_column(
        ForeignKey("sound_rule.id", ondelete="SET NULL")
    )
    # normalised lemma followed by normalised alts, '|' separated (same order as lemma, *alt)
    search_norm: Mapped[str] = mapped_column(Text, default="")

    concept: Mapped[Concept] = relationship(back_populates="forms", lazy="raise")


class Etymology(Base):
    __tablename__ = "etymology"
    __table_args__ = (
        Index("ix_etymology_concept", "concept_id"),
        Index("ix_etymology_src", "source_lang"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    concept_id: Mapped[str] = mapped_column(ForeignKey("concept.id", ondelete="CASCADE"))
    position: Mapped[int] = mapped_column(SmallInteger)
    langs: Mapped[list[str]] = mapped_column(ARRAY(String(2)))
    source_lang: Mapped[str] = mapped_column(String(8))
    form: Mapped[str] = mapped_column(String(80))
    form_native: Mapped[str | None] = mapped_column(String(80))
    gloss: Mapped[str | None] = mapped_column(String(120))
    note: Mapped[str | None] = mapped_column(String(280))
    confidence: Mapped[str] = mapped_column(String(6))


class Link(Base):
    __tablename__ = "link"
    __table_args__ = (Index("ix_link_concept", "concept_id"), Index("ix_link_type", "type"))

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    concept_id: Mapped[str] = mapped_column(ForeignKey("concept.id", ondelete="CASCADE"))
    position: Mapped[int] = mapped_column(SmallInteger)
    a: Mapped[str] = mapped_column(String(2))
    b: Mapped[str] = mapped_column(String(2))
    type: Mapped[str] = mapped_column(String(16))
    note: Mapped[str | None] = mapped_column(String(280))


class Example(Base):
    __tablename__ = "example"
    __table_args__ = (UniqueConstraint("concept_id", "idx"),)

    id: Mapped[str] = mapped_column(String(100), primary_key=True)  # "<conceptId>#<i>"
    concept_id: Mapped[str] = mapped_column(
        ForeignKey("concept.id", ondelete="CASCADE"), index=True
    )
    idx: Mapped[int] = mapped_column(SmallInteger)
    register: Mapped[str] = mapped_column(String(10))

    texts: Mapped[list[ExampleText]] = relationship(lazy="raise", cascade="all, delete-orphan")


class ExampleText(Base):
    __tablename__ = "example_text"

    example_id: Mapped[str] = mapped_column(
        ForeignKey("example.id", ondelete="CASCADE"), primary_key=True
    )
    lang: Mapped[str] = mapped_column(String(2), primary_key=True)
    text: Mapped[str] = mapped_column(Text)
    hl_start: Mapped[int | None] = mapped_column(SmallInteger)
    hl_end: Mapped[int | None] = mapped_column(SmallInteger)


class SoundRule(Base):
    __tablename__ = "sound_rule"
    __table_args__ = (Index("ix_sound_rule_langs", "from_lang", "to_lang"),)

    id: Mapped[str] = mapped_column(String(60), primary_key=True)
    title: Mapped[str] = mapped_column(String(120))
    from_lang: Mapped[str] = mapped_column(String(2))
    to_lang: Mapped[str] = mapped_column(String(2))
    category: Mapped[str] = mapped_column(String(12))
    reliability: Mapped[str] = mapped_column(String(6))
    pattern: Mapped[str] = mapped_column(Text)
    replacement: Mapped[str] = mapped_column(Text)
    explanation_md: Mapped[str] = mapped_column(Text)
    coverage: Mapped[int] = mapped_column(Integer, server_default="0")

    examples: Mapped[list[RuleExample]] = relationship(
        order_by="RuleExample.position", lazy="raise", cascade="all, delete-orphan"
    )


class RuleExample(Base):
    __tablename__ = "rule_example"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    rule_id: Mapped[str] = mapped_column(
        ForeignKey("sound_rule.id", ondelete="CASCADE"), index=True
    )
    position: Mapped[int] = mapped_column(SmallInteger)
    source: Mapped[str] = mapped_column(String(120))
    target: Mapped[str] = mapped_column(String(120))
    gloss_en: Mapped[str] = mapped_column(String(160))
    exception: Mapped[bool] = mapped_column(Boolean, server_default="false")


class RuleConcept(Base):
    """Concepts whose from-form the rule turns into the to-form (precomputed coverage)."""

    __tablename__ = "rule_concept"
    __table_args__ = (Index("ix_rule_concept_concept", "concept_id"),)

    rule_id: Mapped[str] = mapped_column(
        ForeignKey("sound_rule.id", ondelete="CASCADE"), primary_key=True
    )
    concept_id: Mapped[str] = mapped_column(
        ForeignKey("concept.id", ondelete="CASCADE"), primary_key=True
    )


class FalseFriend(Base):
    __tablename__ = "false_friend"
    __table_args__ = (
        Index("ix_false_friend_lang", "lang"),
        Index("ix_false_friend_word_norm", "word_norm"),
        Index("ix_false_friend_say_norm", "say_norm"),
    )

    id: Mapped[str] = mapped_column(String(60), primary_key=True)
    word: Mapped[str] = mapped_column(String(120))
    lang: Mapped[str] = mapped_column(String(2))
    real_meaning_en: Mapped[str] = mapped_column(Text)
    looks_like: Mapped[str] = mapped_column(String(120))
    looks_like_lang: Mapped[str] = mapped_column(String(2))
    looks_like_meaning_en: Mapped[str] = mapped_column(Text)
    say_instead: Mapped[str] = mapped_column(String(160))
    explanation_en: Mapped[str] = mapped_column(Text)
    trap_sentence: Mapped[str] = mapped_column(Text)
    correct_sentence: Mapped[str] = mapped_column(Text)
    severity: Mapped[int] = mapped_column(SmallInteger)
    word_norm: Mapped[str] = mapped_column(String(160))
    say_norm: Mapped[str] = mapped_column(String(200))


class Scenario(Base):
    """Roleplay scenario.

    Metadata lives in real columns (listing, filtering, ordering); the node graph is stored
    as one JSONB ``document`` (the validated content-schema ``Scenario``). The graph is only
    ever read and written as a whole, never queried node by node, so normalising nodes and
    choices into tables would add joins and a seeder per table with no query benefit.
    """

    __tablename__ = "scenario"

    id: Mapped[str] = mapped_column(String(60), primary_key=True)
    title_en: Mapped[str] = mapped_column(String(160))
    emoji: Mapped[str] = mapped_column(String(16))
    context: Mapped[str] = mapped_column(String(12))
    langs: Mapped[list[str]] = mapped_column(ARRAY(String(2)))
    theme_id: Mapped[str] = mapped_column(String(60))
    cefr: Mapped[str] = mapped_column(String(2))
    npc_role_en: Mapped[str] = mapped_column(String(200))
    npc_voice: Mapped[str] = mapped_column(String(6))
    node_count: Mapped[int] = mapped_column(SmallInteger)
    document: Mapped[dict[str, Any]] = mapped_column(JSONB)


# ---------------------------------------------------------------- user data


class AppUser(Base):
    __tablename__ = "app_user"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    created_at: Mapped[datetime] = mapped_column(TZ, server_default=func.now())


class UserSettings(Base):
    __tablename__ = "user_settings"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.id", ondelete="CASCADE"), primary_key=True
    )
    data: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)


class SrsCard(Base):
    __tablename__ = "srs_card"
    __table_args__ = (
        UniqueConstraint("user_id", "concept_id", "lang", "kind"),
        Index("ix_srs_card_queue", "user_id", "lang", "state", "due"),
        Index("ix_srs_card_concept", "concept_id"),
        CheckConstraint("state IN ('new','learning','review','relearning')", name="state"),
        CheckConstraint("kind IN ('recognize','produce','listen')", name="kind"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("app_user.id", ondelete="CASCADE"))
    concept_id: Mapped[str] = mapped_column(ForeignKey("concept.id", ondelete="CASCADE"))
    lang: Mapped[str] = mapped_column(String(2))
    kind: Mapped[str] = mapped_column(String(10))
    state: Mapped[str] = mapped_column(String(10), server_default="new")
    due: Mapped[datetime] = mapped_column(TZ, server_default=func.now())
    stability: Mapped[float | None] = mapped_column(Float)
    difficulty: Mapped[float | None] = mapped_column(Float)
    step: Mapped[int | None] = mapped_column(SmallInteger)
    last_review: Mapped[datetime | None] = mapped_column(TZ)
    reps: Mapped[int] = mapped_column(Integer, server_default="0")
    lapses: Mapped[int] = mapped_column(Integer, server_default="0")
    first_reviewed_at: Mapped[datetime | None] = mapped_column(TZ)
    created_at: Mapped[datetime] = mapped_column(TZ, server_default=func.now())


class SrsReview(Base):
    __tablename__ = "srs_review"
    __table_args__ = (
        Index("ix_srs_review_user_time", "user_id", "reviewed_at"),
        Index("ix_srs_review_card", "card_id"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("app_user.id", ondelete="CASCADE"))
    card_id: Mapped[int] = mapped_column(ForeignKey("srs_card.id", ondelete="CASCADE"))
    rating: Mapped[int] = mapped_column(SmallInteger)
    state_before: Mapped[str] = mapped_column(String(10))
    answer: Mapped[str | None] = mapped_column(Text)
    interference_lang: Mapped[str | None] = mapped_column(String(2))
    duration_ms: Mapped[int | None] = mapped_column(Integer)
    reviewed_at: Mapped[datetime] = mapped_column(TZ, server_default=func.now())


class TriageDecision(Base):
    __tablename__ = "triage_decision"
    __table_args__ = (
        UniqueConstraint("user_id", "concept_id", "lang"),
        Index("ix_triage_user_lang", "user_id", "lang", "verdict"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("app_user.id", ondelete="CASCADE"))
    concept_id: Mapped[str] = mapped_column(ForeignKey("concept.id", ondelete="CASCADE"))
    lang: Mapped[str] = mapped_column(String(2))
    verdict: Mapped[str] = mapped_column(String(5))
    decided_at: Mapped[datetime] = mapped_column(TZ, server_default=func.now())


class ScenarioRun(Base):
    __tablename__ = "scenario_run"
    __table_args__ = (
        Index("ix_scenario_run_user_scenario", "user_id", "scenario_id", "finished_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("app_user.id", ondelete="CASCADE"))
    scenario_id: Mapped[str] = mapped_column(String(60))  # no FK: runs survive content reseeds
    lang: Mapped[str] = mapped_column(String(2))
    path: Mapped[list[str]] = mapped_column(JSONB)
    qualities: Mapped[list[str]] = mapped_column(JSONB)
    outcome: Mapped[str] = mapped_column(String(8))
    score: Mapped[int] = mapped_column(SmallInteger)
    finished_at: Mapped[datetime] = mapped_column(TZ, server_default=func.now())


class AudioAsset(Base):
    __tablename__ = "audio_asset"
    __table_args__ = (Index("ix_audio_asset_ref", "ref"),)

    hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    ref: Mapped[str] = mapped_column(String(200))
    text: Mapped[str] = mapped_column(Text)
    lang: Mapped[str] = mapped_column(String(2))
    voice_id: Mapped[str] = mapped_column(String(40))
    model_id: Mapped[str] = mapped_column(String(40))
    path: Mapped[str] = mapped_column(String(200))
    chars: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(TZ, server_default=func.now())


class TtsUsage(Base):
    __tablename__ = "tts_usage"

    month: Mapped[str] = mapped_column(String(7), primary_key=True)  # "2026-12"
    chars: Mapped[int] = mapped_column(Integer, server_default="0")


class ContentFlag(Base):
    __tablename__ = "content_flag"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("app_user.id", ondelete="CASCADE"))
    target_type: Mapped[str] = mapped_column(String(12))
    target_id: Mapped[str] = mapped_column(String(120))
    message: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(TZ, server_default=func.now())
