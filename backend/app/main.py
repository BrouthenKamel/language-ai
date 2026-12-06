"""Application factory."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routers import (
    audio,
    concepts,
    drills,
    flags,
    meta,
    progress,
    scenarios,
    search,
    settings,
    srs,
    transfer,
    triage,
)
from app.db.session import get_engine
from app.services.tts import ElevenLabsProvider, build_tts
from app.settings import get_settings


def create_app() -> FastAPI:
    cfg = get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.tts = build_tts(cfg)
        yield
        provider = app.state.tts.provider
        if isinstance(provider, ElevenLabsProvider):
            await provider.aclose()
        await get_engine().dispose()

    app = FastAPI(title="Pont API", version="1.0.0", lifespan=lifespan)
    app.state.tts = build_tts(cfg)  # also available when lifespan is not run (tests)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    api = APIRouter(prefix="/api/v1")
    for module in (
        meta, concepts, search, transfer, triage, srs, progress, drills, scenarios, audio,
        settings, flags,
    ):  # fmt: skip
        api.include_router(module.router)
    app.include_router(api)
    if cfg.serve_media:
        try:
            (cfg.media_dir / "audio").mkdir(parents=True, exist_ok=True)
            app.mount("/media", StaticFiles(directory=cfg.media_dir), name="media")
        except OSError:  # media dir not writable (e.g. local dev without /data): skip the mount
            pass
    return app


app = create_app()
