from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import Session
from app.schemas.misc import SearchResult
from app.services.search import search as run_search

router = APIRouter(tags=["search"])


@router.get("/search", response_model=SearchResult)
async def search(
    session: Session,
    q: Annotated[str, Query(max_length=100)] = "",
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
) -> SearchResult:
    return SearchResult(items=await run_search(session, q, limit))
