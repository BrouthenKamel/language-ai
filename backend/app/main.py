"""Application factory."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException
from starlette.responses import Response
from starlette.types import Scope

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


class SPAStaticFiles(StaticFiles):
    """Serves the built frontend; unknown non-API paths fall back to index.html (client routing)."""

    NO_CACHE = frozenset({"index.html", "sw.js", "manifest.webmanifest"})

    async def get_response(self, path: str, scope: Scope) -> Response:
        try:
            response = await super().get_response(path, scope)
        except HTTPException as exc:
            if exc.status_code != 404 or path.startswith(("api/", "media/", "assets/")):
                raise
            path = "index.html"
            response = await super().get_response(path, scope)
        if path.startswith("assets/"):
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        elif path in self.NO_CACHE or path in ("", "."):
            response.headers["Cache-Control"] = "no-cache"
        return response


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
    if cfg.static_dir and (cfg.static_dir / "index.html").is_file():
        app.mount("/", SPAStaticFiles(directory=cfg.static_dir, html=True), name="spa")
    return app


app = create_app()
