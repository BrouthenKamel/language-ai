from __future__ import annotations

from typing import Literal

from pydantic import Field

from app.schemas.common import CamelModel, Target


class LastRun(CamelModel):
    outcome: str
    finished_at: str
    score: int


class ScenarioSummary(CamelModel):
    id: str
    title_en: str
    emoji: str
    context: str
    langs: list[Target]
    theme: str
    cefr: str
    npc_role_en: str
    node_count: int
    concept_count: int = 0
    last_run: LastRun | None


class ScenarioList(CamelModel):
    items: list[ScenarioSummary]


class RunIn(CamelModel):
    lang: Target
    path: list[str] = Field(max_length=200)
    qualities: list[Literal["best", "ok", "wrong"]] = Field(max_length=200)
    outcome: Literal["success", "partial", "fail"]


class RunOut(CamelModel):
    id: int
    score: int
