from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic.alias_generators import to_camel
from sqlalchemy import func, select

from app.api.deps import Session
from app.db import models as m
from app.schemas import scenario as sc

router = APIRouter(prefix="/scenarios", tags=["scenarios"])
USER_ID = 1
QUALITY_WEIGHT = {"best": 1.0, "ok": 0.6, "wrong": 0.0}


def camelize(value: Any) -> Any:
    if isinstance(value, dict):
        return {to_camel(k): camelize(v) for k, v in value.items()}
    if isinstance(value, list):
        return [camelize(v) for v in value]
    return value


def run_score(qualities: list[str]) -> int:
    """round(100 x mean(best=1, ok=0.6, wrong=0)), half up; no choices -> 0."""
    if not qualities:
        return 0
    return int(100 * sum(QUALITY_WEIGHT[q] for q in qualities) / len(qualities) + 0.5)


@router.get("", response_model=sc.ScenarioList)
async def list_scenarios(session: Session) -> sc.ScenarioList:
    latest = (
        select(m.ScenarioRun.scenario_id, func.max(m.ScenarioRun.id).label("rid"))
        .where(m.ScenarioRun.user_id == USER_ID)
        .group_by(m.ScenarioRun.scenario_id)
        .subquery()
    )
    rows = await session.execute(
        select(m.Scenario, m.ScenarioRun)
        .outerjoin(latest, latest.c.scenario_id == m.Scenario.id)
        .outerjoin(m.ScenarioRun, m.ScenarioRun.id == latest.c.rid)
        .order_by(m.Scenario.cefr, m.Scenario.id)
    )
    return sc.ScenarioList(
        items=[
            sc.ScenarioSummary(
                id=s.id, title_en=s.title_en, emoji=s.emoji, context=s.context,
                langs=s.langs, theme=s.theme_id, cefr=s.cefr,  # type: ignore[arg-type]
                npc_role_en=s.npc_role_en, node_count=s.node_count,
                last_run=sc.LastRun(
                    outcome=r.outcome, finished_at=r.finished_at.isoformat(), score=r.score
                )
                if r
                else None,
            )
            for s, r in rows.all()
        ]
    )  # fmt: skip


@router.get("/{scenario_id}")
async def get_scenario(scenario_id: str, session: Session) -> dict[str, Any]:
    row = await session.get(m.Scenario, scenario_id)
    if row is None:
        raise HTTPException(404, f"unknown scenario '{scenario_id}'")
    return camelize(row.document)  # type: ignore[no-any-return]


@router.post("/{scenario_id}/runs", response_model=sc.RunOut)
async def record_run(scenario_id: str, body: sc.RunIn, session: Session) -> sc.RunOut:
    row = await session.get(m.Scenario, scenario_id)
    if row is None:
        raise HTTPException(404, f"unknown scenario '{scenario_id}'")
    if body.lang not in row.langs:
        raise HTTPException(422, f"scenario is not available in '{body.lang}'")
    run = m.ScenarioRun(
        user_id=USER_ID, scenario_id=scenario_id, lang=body.lang, path=body.path,
        qualities=list(body.qualities), outcome=body.outcome, score=run_score(list(body.qualities)),
    )  # fmt: skip
    session.add(run)
    await session.commit()
    return sc.RunOut(id=run.id, score=run.score)
