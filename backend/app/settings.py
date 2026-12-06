"""Runtime configuration, read from the environment (and ``.env`` in development)."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field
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

    @property
    def tts_available(self) -> bool:
        return self.tts_enabled and bool(self.elevenlabs_api_key)


@lru_cache
def get_settings() -> AppSettings:
    return AppSettings()
