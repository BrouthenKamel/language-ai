from __future__ import annotations

from typing import Literal

from pydantic import Field, field_validator

from app.schemas.common import TARGETS, CamelModel, Known, Target


class Settings(CamelModel):
    focus_lang: Target = "es"
    phase: Literal["spain", "italy"] = "spain"
    visible_targets: list[Target] = Field(default_factory=lambda: list(TARGETS))
    known_order: list[Known] = Field(default_factory=lambda: ["fr", "en", "ar"])  # type: ignore[arg-type, return-value]
    register_default: Literal["formal", "informal"] = "formal"
    daily_new_limit: int = Field(default=15, ge=0, le=200)
    theme: Literal["system", "light", "dark"] = "system"
    autoplay_audio: bool = True
    show_ipa: bool = True
    show_arabic_vocalized: bool = True
    premium_audio_for_sentences: bool = False

    @field_validator("visible_targets", "known_order")
    @classmethod
    def _non_empty_unique(cls, v: list[str]) -> list[str]:
        if not v or len(set(v)) != len(v):
            raise ValueError("must be non-empty and contain no duplicates")
        return v


class SettingsPatch(CamelModel):
    """Same fields, all optional: only the keys present in the request are applied."""

    focus_lang: Target | None = None
    phase: Literal["spain", "italy"] | None = None
    visible_targets: list[Target] | None = None
    known_order: list[Known] | None = None
    register_default: Literal["formal", "informal"] | None = None
    daily_new_limit: int | None = None
    theme: Literal["system", "light", "dark"] | None = None
    autoplay_audio: bool | None = None
    show_ipa: bool | None = None
    show_arabic_vocalized: bool | None = None
    premium_audio_for_sentences: bool | None = None
