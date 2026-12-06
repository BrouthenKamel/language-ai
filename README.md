# Pont: a language-transfer lab

[![Pont on mobile: a concept page showing what you already know](docs/walkthrough/04-concept.png)](docs/WALKTHROUGH.md)

**New here?** Read the [illustrated walkthrough](docs/WALKTHROUGH.md) or watch the [1-minute tour](frontend/public/onboarding/tour.mp4). Regenerate the screenshots and video with `cd frontend && pnpm walkthrough`.

**Pont** ("bridge" in French and Catalan) is for adults who already speak several languages. It teaches **Castilian Spanish, Catalan and Italian** by building on what you already know: **French, English and Modern Standard Arabic**.

Pont is not a flashcard app with a mascot. Every target word is shown as a *bridge*:
- a French cognate,
- an Arabic loan (*aceite* ← الزيت *az-zayt*),
- a sound rule (fr *-té* → es *-dad* / ca *-tat* / it *-tà*),
- or an explicit warning when no bridge exists, or when the obvious one is a trap.

The three targets are learned **as siblings**: one Romance core, three surface forms.

## Quick start

```bash
cp .env.example .env        # add your ELEVENLABS_API_KEY (optional; the app falls back to browser voices)
make up                     # builds db + api + web; runs migrations and seeds all content
open http://localhost:8080
```

| URL | What |
|---|---|
| http://localhost:8080 | The app (nginx serves the PWA and proxies `/api` and `/media`) |
| http://localhost:8000/docs | OpenAPI docs for the FastAPI backend |

Other commands:

| Command | What it does |
|---|---|
| `make test` | Backend test suite against a throwaway Postgres |
| `make lint` | ruff + mypy |
| `make validate` | Content validator (schema, orthography, rule soundness, graph checks) |
| `make seed` | Re-seed content into the running DB. Idempotent; user progress is kept |
| `make audio-prewarm` | Pre-generate lemma audio for the *First 72 hours* pack, within budget |
| `cd frontend && pnpm dev:mock` | Frontend alone with an in-browser mock API (MSW) |
| `cd frontend && pnpm e2e` | Playwright end-to-end tests against the running stack |

## What's inside

**Content:** about 1,330 concepts across 20 themes. Each concept has:
- all six languages, with IPA, gender and articles,
- typed transfer links,
- etymology, with honest confidence levels,
- 2,560 example sentences, each translated into all six languages.

There are also:
- 42 branching scenarios (Madrid, Barcelona in Catalan and Spanish, Italy),
- 41 machine-checked sound rules,
- 68 false friends, including traps *between* the siblings (es *burro* "donkey" / it *burro* "butter"),
- 8 survival packs.

**Features:**
- Concept pages with a letter-level sibling diff, a bridge panel and an Al-Andalus card for Arabic loans.
- **Transfer score** for every word, with a *Free Words* triage inbox: words you can already read never become flashcards.
- FSRS spaced repetition with three card kinds: recognize, produce (typed) and listen.
- **Sibling-interference detection.** Type the Italian word on a Spanish card and Pont tells you exactly that, instead of just marking it wrong.
- Scenario player where a wrong line leads to a repair turn.
- Drills: Rule Decoder, False-friend Minefield, Spot-the-language.
- Transfer Lab: sound rules, false friends, Arabic loans, divergences.
- Progress page, ⌘K palette, keyboard-first study, dark mode, installable PWA.

## Architecture

```
content_schema/   Pydantic v2 contract for all content (shared by the validator and the backend loader)
content/          themes.json · concepts/<theme>/<subtheme>.json · scenarios/*.json · rules.json · false_friends.json
  tools/          validate.py (quality gate) · dedupe.py (cross-theme merge)
backend/          FastAPI · SQLAlchemy 2 (async) · Alembic · FSRS · ElevenLabs TTS with cache + budget
  app/api/routers/   one router per domain (concepts, srs, triage, drills, scenarios, audio, …)
  app/services/      pure domain logic: transfer scoring, grading, queueing, drills, seeding, TTS
  tests/             pytest against real Postgres
frontend/         React 19 · TypeScript (strict) · Vite · Tailwind v4 · TanStack Query · React Router 7 · PWA
  src/api/           typed client matching docs/API_CONTRACT.md
  src/features/      concept, study and shell feature modules
  src/routes/        one file per screen
  e2e/               Playwright journeys
docs/             API_CONTRACT.md · DESIGN_SPEC.md · CONTENT_GUIDE.md · DECISIONS.md · reviews/
```

- **Data flow.** Content is authored as JSON and validated against `content_schema`. On every API start, `app.cli seed` upserts it into Postgres and precomputes transfer scores and rule coverage. User state (cards, reviews, triage, scenario runs, settings) lives in separate tables keyed by `user_id`, so a reseed never loses progress.
- **Audio.** The client asks for `/api/v1/audio?ref=c:food.oil:es`. The server only synthesizes content it knows, never arbitrary text. Clips are cached on a volume by `sha256(text|lang|voice|model)`, and a monthly character budget (`TTS_MONTHLY_CHAR_BUDGET`) is enforced in the DB. Autoplay never spends budget. When there's no clip, the browser's `speechSynthesis` speaks instead.
- **Voices.** Castilian Spanish, Central Catalan and standard Italian native voices (see `docs/DECISIONS.md`).

## Adding content

1. Read `docs/CONTENT_GUIDE.md` and copy the shape of `docs/examples/concept_example.json`.
2. Add or extend `content/concepts/<theme>/<subtheme>.json`.
3. Run `make validate` until there are 0 errors, then `make seed`.

## Docs

| File | What |
|---|---|
| `docs/API_CONTRACT.md` | The frozen API both sides implement |
| `docs/DESIGN_SPEC.md` | Design system, screens, signature moments |
| `docs/DECISIONS.md` | Decision log |
| `docs/MORNING_REPORT.md` | Build report: what was built and verified, known gaps |

## Deploying (Railway or any Docker PaaS)

The root `Dockerfile` builds one image: the API also serves the built frontend and the audio cache.
`docker-compose.yml` stays the local setup.

1. Create a project from this repo. Railway picks up `railway.json`; leave Root Directory empty.
2. Add a **PostgreSQL** service. On the app service, set `DATABASE_URL=${{Postgres.DATABASE_URL}}`.
   Both `postgres://` and `postgresql://` URLs work.
3. Set `ELEVENLABS_API_KEY`, plus `TTS_MONTHLY_CHAR_BUDGET` if you want a different cap.
4. Attach a **volume** mounted at `/data/media`, so generated audio survives redeploys and isn't paid for twice.
   Railway mounts volumes as root, so also set `RAILWAY_RUN_UID=0`.
5. Generate a domain. Migrations and the content seed run automatically on every boot; the healthcheck is `/api/v1/health`.

> The app has no authentication yet: anyone with the URL shares your progress and your TTS budget.
> The monthly budget guard caps the spend.

