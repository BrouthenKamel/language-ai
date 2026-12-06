# Build context is the repository ROOT:  docker build -f backend/Dockerfile .
FROM python:3.12-slim AS builder
RUN pip install --no-cache-dir uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /app
# keep the relative layout so the lockfile's ../content_schema path dependency resolves
COPY content_schema ./content_schema
COPY backend/pyproject.toml backend/uv.lock ./backend/
WORKDIR /app/backend
RUN uv sync --frozen --no-dev

FROM python:3.12-slim AS runtime
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 \
    PATH="/app/backend/.venv/bin:$PATH" \
    CONTENT_DIR=/app/content MEDIA_DIR=/data/media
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
RUN chmod +x docker-entrypoint.sh
USER pont
EXPOSE 8000
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
