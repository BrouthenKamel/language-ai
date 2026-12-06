# Single-service image for PaaS deploys (Railway, Render, Fly): the API also serves the built
# frontend and the audio cache. Local development keeps using docker-compose.yml (api + nginx web).
# Build context is the repository root:  docker build .

FROM node:22-alpine AS web
RUN corepack enable && corepack prepare pnpm@9.1.0 --activate
WORKDIR /web
COPY frontend/package.json frontend/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY frontend/ ./
RUN pnpm build

FROM python:3.12-slim AS builder
RUN pip install --no-cache-dir uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /app
COPY content_schema ./content_schema
COPY backend/pyproject.toml backend/uv.lock ./backend/
WORKDIR /app/backend
RUN uv sync --frozen --no-dev

FROM python:3.12-slim AS runtime
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 \
    PATH="/app/backend/.venv/bin:$PATH" \
    CONTENT_DIR=/app/content MEDIA_DIR=/data/media STATIC_DIR=/app/static
RUN useradd --system --uid 10001 --home /app pont \
    && mkdir -p /data/media && chown -R pont /data
WORKDIR /app/backend
COPY --from=builder /app/content_schema /app/content_schema
COPY --from=builder /app/backend/.venv /app/backend/.venv
COPY backend/alembic.ini ./
COPY backend/alembic ./alembic
COPY backend/app ./app
COPY backend/docker-entrypoint.sh ./
COPY content /app/content
COPY --from=web /web/dist /app/static
RUN chmod +x docker-entrypoint.sh
USER pont
EXPOSE 8000
ENTRYPOINT ["./docker-entrypoint.sh"]
# PaaS platforms inject $PORT; behind their proxy, trust X-Forwarded-* from any hop
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
