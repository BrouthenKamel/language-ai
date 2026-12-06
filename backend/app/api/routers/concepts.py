from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select

from app.api.deps import Session
from app.schemas.common import Target, TransferLabel
from app.schemas.concept import ConceptDetail, ConceptList
from app.services import browse, views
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


@router.get("/concepts/{concept_id}", response_model=ConceptDetail)
async def concept_detail(concept_id: str, session: Session) -> ConceptDetail:
    found = await views.details(session, [concept_id])
    if not found:
        raise HTTPException(404, f"unknown concept '{concept_id}'")
    return found[0]
