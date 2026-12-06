from __future__ import annotations

from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_session
from app.services.tts import TtsService
from app.settings import AppSettings, get_settings

Session = Annotated[AsyncSession, Depends(get_session)]
Settings = Annotated[AppSettings, Depends(get_settings)]


def get_tts(request: Request) -> TtsService:
    return request.app.state.tts  # type: ignore[no-any-return]


Tts = Annotated[TtsService, Depends(get_tts)]
