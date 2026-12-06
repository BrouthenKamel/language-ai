from __future__ import annotations

from fastapi import APIRouter

from app.api.deps import Session
from app.schemas.progress import Progress
from app.services.progress import build_progress

router = APIRouter(tags=["progress"])


@router.get("/progress", response_model=Progress)
async def progress(session: Session) -> Progress:
    return await build_progress(session)
