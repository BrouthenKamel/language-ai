"""Single-service deploy support: hosted-Postgres URLs and the API serving the built SPA."""

from __future__ import annotations

from pathlib import Path

import httpx
import pytest

from app.main import SPAStaticFiles
from app.settings import AppSettings


@pytest.mark.parametrize(
    ("given", "expected"),
    [
        ("postgresql://u:p@h:5432/d", "postgresql+asyncpg://u:p@h:5432/d"),
        ("postgres://u:p@h/d", "postgresql+asyncpg://u:p@h/d"),
        ("postgresql+asyncpg://u:p@h/d", "postgresql+asyncpg://u:p@h/d"),
        (
            "postgresql://u:p@ep-x.neon.tech/d?sslmode=require&channel_binding=require",
            "postgresql+asyncpg://u:p@ep-x.neon.tech/d?ssl=require",
        ),
    ],
)
def test_database_url_normalised_to_asyncpg(given: str, expected: str) -> None:
    assert AppSettings(database_url=given).database_url == expected


async def test_spa_fallback_and_cache_headers(tmp_path: Path) -> None:
    from fastapi import FastAPI

    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<!doctype html>app")
    (tmp_path / "assets" / "main-abc.js").write_text("js")
    app = FastAPI()
    app.mount("/", SPAStaticFiles(directory=tmp_path, html=True))
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as c:
        root = await c.get("/")
        assert root.status_code == 200 and root.headers["cache-control"] == "no-cache"
        deep = await c.get("/study/session")  # client-side route
        assert deep.status_code == 200 and "app" in deep.text
        asset = await c.get("/assets/main-abc.js")
        assert "immutable" in asset.headers["cache-control"]
        assert (await c.get("/api/v1/nope")).status_code == 404  # never masked by index.html
        assert (await c.get("/assets/missing.js")).status_code == 404  # stale chunk: no HTML
