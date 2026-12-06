#!/bin/sh
# wait for the database -> migrate -> seed content -> start the server
set -e

python - <<'PY'
import asyncio, os, sys, time
import asyncpg

url = os.environ["DATABASE_URL"].replace("postgresql+asyncpg://", "postgresql://")

async def main() -> None:
    for attempt in range(60):
        try:
            await (await asyncpg.connect(url, timeout=3)).close()
            return
        except Exception as exc:
            print(f"waiting for database ({attempt + 1}/60): {exc}", flush=True)
            time.sleep(1)
    sys.exit("database never became available")

asyncio.run(main())
PY

alembic upgrade head
python -m app.cli seed
exec "$@"
