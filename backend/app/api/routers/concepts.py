from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select

from app.api.deps import Session
from app.db import models as m
from app.schemas.common import Target, TransferLabel
from app.schemas.concept import (
    ConceptDetail,
    ConceptList,
    ConceptScenarios,
    ParallelList,
    ScenarioRef,
)
from app.services import browse, parallel, scenario_concepts, views
from app.services.user_settings import get_user_settings

router = APIRouter(tags=["concepts"])


@router.get("/concepts", response_model=ConceptList)
async def list_concepts(
    session: Session,
    theme: str | None = None,
    subtheme: str | None = None,
    pack: str | None = None,
    cefr: str | None = None,
    label: TransferLabel | None = None,
    lang: Target | None = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> ConceptList:
    lang = lang or (await get_user_settings(session)).focus_lang
    base = browse.concept_id_query(
        theme=theme, subtheme=subtheme, pack=pack, cefr=cefr, label=label, lang=lang
    )
    total = await session.scalar(select(func.count()).select_from(base.order_by(None).subquery()))
    ids = (await session.execute(base.limit(limit).offset(offset))).scalars().all()
    return ConceptList(items=await views.summaries(session, ids), total=total or 0)


@router.get("/parallel", response_model=ParallelList)
async def parallel_list(
    session: Session,
    theme: str | None = None,
    subtheme: str | None = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
    contrast: Literal["all", "diverge", "false_friend", "arabic_loan"] = "all",
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> ParallelList:
    """All six forms per concept (plus link/contrast flags) for the parallel table."""
    return await parallel.parallel_rows(
        session, theme=theme, subtheme=subtheme, q=q, contrast=contrast, limit=limit, offset=offset
    )


@router.get("/concepts/{concept_id}", response_model=ConceptDetail)
async def concept_detail(concept_id: str, session: Session) -> ConceptDetail:
    found = await views.details(session, [concept_id])
    if not found:
        raise HTTPException(404, f"unknown concept '{concept_id}'")
    return found[0]


@router.get("/concepts/{concept_id}/scenarios", response_model=ConceptScenarios)
async def concept_scenarios(concept_id: str, session: Session) -> ConceptScenarios:
    forms = (
        await session.execute(
            select(m.Form.lang, m.Form.lemma, m.Form.alt).where(
                m.Form.concept_id == concept_id, m.Form.lang.in_(["es", "ca", "it"])
            )
        )
    ).all()
    if not forms and await session.get(m.Concept, concept_id) is None:
        raise HTTPException(404, f"unknown concept '{concept_id}'")
    keys = {
        lang: scenario_concepts.lemma_keys(lemma, list(alt or [])) for lang, lemma, alt in forms
    }
    rows = (
        (await session.execute(select(m.Scenario).order_by(m.Scenario.cefr, m.Scenario.id)))
        .scalars()
        .all()
    )
    return ConceptScenarios(
        items=[
            ScenarioRef(id=s.id, title_en=s.title_en, emoji=s.emoji, context=s.context, cefr=s.cefr)
            for s in rows
            if scenario_concepts.concept_in_scenario(s.document, keys)
        ]
    )
