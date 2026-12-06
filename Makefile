.PHONY: up down logs seed test lint validate audio-prewarm testdb

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f --tail=100

seed:
	docker compose exec api python -m app.cli seed

audio-prewarm:
	docker compose exec api python -m app.cli audio-prewarm --pack first_72h

testdb:
	@docker start pont-testdb >/dev/null 2>&1 || docker run -d --name pont-testdb \
		-e POSTGRES_PASSWORD=test -p 55432:5432 postgres:16-alpine >/dev/null
	@until docker exec pont-testdb pg_isready -U postgres >/dev/null 2>&1; do sleep 1; done

test: testdb
	cd backend && uv run pytest -q

lint:
	cd backend && uv run ruff check . && uv run ruff format --check . && uv run mypy app

validate:
	python3 content/tools/validate.py
