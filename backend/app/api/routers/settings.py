from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import ValidationError

from app.api.deps import Session
from app.schemas.settings import Settings, SettingsPatch
from app.services.user_settings import get_user_settings, update_user_settings

router = APIRouter(tags=["settings"])


@router.get("/settings", response_model=Settings)
async def read_settings(session: Session) -> Settings:
    return await get_user_settings(session)


@router.put("/settings", response_model=Settings)
async def put_settings(patch: SettingsPatch, session: Session) -> Settings:
    try:
        return await update_user_settings(session, patch)
    except ValidationError as exc:
        raise HTTPException(422, str(exc.errors()[0]["msg"])) from exc
