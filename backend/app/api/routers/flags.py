from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.api.deps import Session
from app.db import models as m
from app.schemas.misc import FlagIn, FlagOut

router = APIRouter(tags=["flags"])


@router.post("/flags", response_model=FlagOut)
async def create_flag(body: FlagIn, session: Session) -> FlagOut:
    message = body.message.strip()
    if not message or len(message) > 2000:
        raise HTTPException(422, "message must be 1-2000 characters")
    flag = m.ContentFlag(
        user_id=1, target_type=body.target_type, target_id=body.target_id, message=message
    )
    session.add(flag)
    await session.commit()
    return FlagOut(id=flag.id)
