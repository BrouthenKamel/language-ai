"""Runtime configuration, read from the environment (and ``.env`` in development)."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class AppSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"), env_file_encoding="utf-8", extra="ignore"
    )

    database_url: str = "postgresql+asyncpg://pont:pont@localhost:5432/pont"
    content_dir: Path = Path("../content")
    media_dir: Path = Path("/data/media")
    elevenlabs_api_key: str = ""
    tts_monthly_char_budget: int = Field(default=15000, ge=0)
    tts_enabled: bool = True
    timezone: str = "Europe/Madrid"  # defines "today" for streaks, daily new limit, forecast
    cors_origins: list[str] = ["http://localhost:5173", "http://localhost:8080"]
    serve_media: bool = True  # FastAPI StaticFiles on /media (dev); nginx does it in prod
    # Built SPA to serve from the API itself (single-service deploys, e.g. Railway). Unset = off.
    static_dir: Path | None = None

    @field_validator("database_url")
    @classmethod
    def _asyncpg_scheme(cls, v: str) -> str:
        """Hosted Postgres (Railway, Render, Heroku) hands out postgres:// or postgresql:// URLs."""
        for prefix in ("postgres://", "postgresql://"):
            if v.startswith(prefix):
                v = "postgresql+asyncpg://" + v[len(prefix) :]
        # Neon/Supabase URLs carry libpq params that asyncpg rejects: sslmode -> ssl, drop the rest
        base, _, query = v.partition("?")
        if not query:
            return v
        params = []
        for pair in query.split("&"):
            key, _, val = pair.partition("=")
            if key == "sslmode":
                params.append(f"ssl={val}")
            elif key not in ("channel_binding", "options"):
                params.append(pair)
        return base + ("?" + "&".join(params) if params else "")

    @property
    def tts_available(self) -> bool:
        return self.tts_enabled and bool(self.elevenlabs_api_key)


@lru_cache
def get_settings() -> AppSettings:
    return AppSettings()
