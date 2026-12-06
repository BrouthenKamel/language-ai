from __future__ import annotations

import asyncio
import os
import subprocess
import sys
import tempfile
from collections.abc import AsyncIterator
from pathlib import Path

import asyncpg
import httpx
import pytest
import pytest_asyncio

from tests import fixtures_content

ADMIN_URL = os.environ.get("TEST_ADMIN_URL", "postgresql://postgres:test@localhost:55432/postgres")
DB_NAME = "pont_test"
_TMP = Path(tempfile.mkdtemp(prefix="pont-test-"))
(_TMP / "content").mkdir()
CONTENT = fixtures_content.build(_TMP / "content")
MEDIA = _TMP / "media"
MEDIA.mkdir()

os.environ["DATABASE_URL"] = (
    ADMIN_URL.rsplit("/", 1)[0].replace("postgresql://", "postgresql+asyncpg://") + f"/{DB_NAME}"
)
os.environ["CONTENT_DIR"] = str(CONTENT)
os.environ["MEDIA_DIR"] = str(MEDIA)
os.environ["ELEVENLABS_API_KEY"] = ""
os.environ["TTS_MONTHLY_CHAR_BUDGET"] = "100"


async def _recreate_db() -> None:
    conn = await asyncpg.connect(ADMIN_URL)
    try:
        await conn.execute(f"DROP DATABASE IF EXISTS {DB_NAME} WITH (FORCE)")
        await conn.execute(f"CREATE DATABASE {DB_NAME}")
    finally:
        await conn.close()


asyncio.run(_recreate_db())
subprocess.run(
    [sys.executable, "-m", "alembic", "upgrade", "head"], check=True, env=os.environ.copy(),
    cwd=Path(__file__).resolve().parents[1],
)  # fmt: skip

from app.db.session import get_engine, get_sessionmaker  # noqa: E402
from app.main import create_app  # noqa: E402
from app.services import seeder  # noqa: E402
from app.services.loader import load_content  # noqa: E402
from app.services.tts import TtsService  # noqa: E402
from app.settings import get_settings  # noqa: E402

USER_TABLES = (
    "srs_review, srs_card, triage_decision, scenario_run, content_flag, user_settings, "
    "audio_asset, tts_usage"
)


class FakeProvider:
    def __init__(self) -> None:
        self.calls: list[tuple[str, str, str, str]] = []
        self.fail = False
        self.exc: Exception | None = None

    async def synthesize(self, text: str, lang: str, voice_id: str, model_id: str) -> bytes:
        self.calls.append((text, lang, voice_id, model_id))
        if self.exc:
            raise self.exc
        if self.fail:
            raise RuntimeError("boom")
        return b"ID3fake-mp3"


@pytest_asyncio.fixture(scope="session", autouse=True)
async def _seeded() -> AsyncIterator[None]:
    bundle = load_content(get_settings().content_dir, strict=True)
    async with get_sessionmaker()() as session:
        await seeder.seed(session, bundle)
        await session.commit()
    yield
    await get_engine().dispose()


@pytest_asyncio.fixture(autouse=True)
async def _clean_user_data(_seeded: None) -> AsyncIterator[None]:
    from sqlalchemy import text

    async with get_sessionmaker()() as session:
        await session.execute(text(f"TRUNCATE {USER_TABLES}"))
        await session.commit()
    for p in MEDIA.glob("audio"):
        import shutil

        shutil.rmtree(p)
    yield


@pytest.fixture(scope="session")
def app():  # type: ignore[no-untyped-def]
    return create_app()


@pytest.fixture
def provider() -> FakeProvider:
    return FakeProvider()


@pytest.fixture
def tts(app, provider: FakeProvider) -> TtsService:  # type: ignore[no-untyped-def]
    service = TtsService(provider, MEDIA, monthly_budget=100, enabled=True)
    app.state.tts = service
    return service


@pytest_asyncio.fixture
async def client(app, tts: TtsService) -> AsyncIterator[httpx.AsyncClient]:  # type: ignore[no-untyped-def]
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test/api/v1") as c:
        yield c


@pytest_asyncio.fixture
async def session() -> AsyncIterator:  # type: ignore[type-arg]
    async with get_sessionmaker()() as s:
        yield s
