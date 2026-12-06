from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import Session
from app.schemas import drills as ds
from app.schemas.common import Target
from app.services import drills
from app.services.user_settings import get_user_settings

router = APIRouter(prefix="/drills", tags=["drills"])
N = Annotated[int, Query(ge=1, le=50)]
Seed = Annotated[int | None, Query(description="Optional seed for deterministic output")]


@router.get("/decoder", response_model=ds.DecoderList)
async def decoder(
    session: Session, lang: Target | None = None, n: N = 10, seed: Seed = None
) -> ds.DecoderList:
    lang = lang or (await get_user_settings(session)).focus_lang
    return ds.DecoderList(items=await drills.decoder(session, lang, n, seed))


@router.get("/minefield", response_model=ds.MinefieldList)
async def minefield(
    session: Session, lang: Target | None = None, n: N = 10, seed: Seed = None
) -> ds.MinefieldList:
    lang = lang or (await get_user_settings(session)).focus_lang
    return ds.MinefieldList(items=await drills.minefield(session, lang, n, seed))


@router.get("/spot", response_model=ds.SpotList)
async def spot(session: Session, n: N = 10, seed: Seed = None) -> ds.SpotList:
    return ds.SpotList(items=await drills.spot(session, n, seed))


@router.get("/contrast", response_model=ds.ContrastList)
async def contrast(
    session: Session, lang: Target | None = None, n: N = 10, seed: Seed = None
) -> ds.ContrastList:
    lang = lang or (await get_user_settings(session)).focus_lang
    return await drills.contrast(session, lang, n, seed)
