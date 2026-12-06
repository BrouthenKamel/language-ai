# Pont: build report

## Status
`docker compose up -d --build` starts the app at **http://localhost:8080** (API docs at http://localhost:8000/docs). It is on `main` at https://github.com/BrouthenKamel/language-ai. Your user state is reset, so the app opens in **first-run** mode.

## What was built
| Area | What's there |
|---|---|
| Content | **1,332 concepts** across 20 themes, each in all 6 languages with IPA, gender/article and transfer links. **2,564 example sentences**, each translated into all six languages. 42 branching scenarios (16 Spain, 12 Barcelona in ca+es, 14 Italy). 41 machine-checked sound rules. 68 false friends, including sibling traps. 8 survival packs (≤60 words each). |
| Content quality | `content/tools/validate.py` checks schema, orthography (¿¡, l·l, Italian accents, Castilianisms in Catalan), rule soundness and scenario graphs, with **0 errors**. A dedupe pass merged 64 cross-theme duplicates; homographs such as *cuenta* (bill vs account) were kept separate. Review passes made ~114 Arabic fixes (`docs/reviews/ar_review.md`) and 68 Catalan fixes (`docs/reviews/ca_review.md`). |
| Backend | FastAPI, async SQLAlchemy 2 and Alembic on Postgres 16. FSRS spaced repetition with card staging (recognize first; listen/produce from a later day). Transfer scoring. Grading that detects sibling interference. Drills: decoder rule blocks, minefield, spot-the-language, contrast. Scenarios with outcomes and related concepts. Progress (readable %). ElevenLabs TTS with a cache and a monthly budget guard. **58 pytest tests**, ruff and mypy clean. |
| Frontend | React 19, TS strict, Tailwind v4 and TanStack Query, built as a PWA. Screens: Today (4 states plus onboarding), Explore/Theme/Pack, the Concept page (sibling diff, "You already know" bridge panel, Al-Andalus card, false-friend callout), Study, Triage, Scenarios, Drills, Transfer Lab, Progress and Settings. ⌘K palette, keyboard-first, dark mode. Signature moments: readable-% reveal, Arabic-loan connector, interference catch, decoder "cracked it", phase-switch reorder (Shift+P). |
| QA | Playwright e2e suite (`cd frontend && pnpm e2e`, 41 passing; audio is always stubbed). Axe accessibility pass with contrast fixes. Two design reviews: `docs/DESIGN_SPEC.md` and `docs/DESIGN_CRITIQUE.md`. |

## ElevenLabs
- You are on the **Starter plan with ~19.5k characters left** this month, so audio is generated only when you tap play, then cached forever. It is capped at `TTS_MONTHLY_CHAR_BUDGET=15000`. Autoplay never spends budget. Full sentences use the browser voice unless you turn on *premium audio for sentences* in Settings.
- Native voices were added to your account: ES Carolina/Aaron, CA Núria/Enric, IT Violetta/Marco. Catalan uses `eleven_v4_turbo`, because the cheaper models don't support Catalan.
- There are no generated images. Budget, plus the MCP sign-in, ruled them out; the visual identity is typographic.

## How the work was organised
Haiku linguists wrote the content (20 theme agents, plus agents for rules/false friends and the three scenario contexts). Sonnet built the backend, frontend and QA. Opus did the product design spec and the critique of the live app. All changes after the first push went through PRs (#1, #2).

**Timeline note:** the account hit its **5-hour usage limit around 01:25**, which stopped every agent. Work resumed after your "continue" at 09:55, so the unattended overnight run was shorter than planned.

## Known gaps / next steps
1. **Native-speaker review.** IPA, Arabic harakat and Catalan were reviewed by models, not humans. Use the in-app *Report issue* (stored in `content_flag`) as you study.
2. **Scenario depth.** The Haiku-written scenarios are 8–11 nodes, and some repair turns are generic. They are worth a richer rewrite pass.
3. **Content coverage.** Some themes are lighter (travel 37, work 38, money 40). Themes are easy to grow: see README → *Adding content*.
4. **CI.** A GitHub Actions workflow was prepared but not pushed: the `gh` token lacks the `workflow` scope. The quality gates run locally with `make test`, `make lint`, `make validate`, `pnpm lint/test/build` and `pnpm e2e`.
5. **Deployment.** This is a single-user app with no auth. Before exposing it publicly, add auth (the schema already keys everything by `user_id`). Keep the ElevenLabs key server-side only.
6. **Smaller items left from the critique** (see `docs/DESIGN_CRITIQUE.md`): pack-progress bars, triage undo with server rollback, `/srs/summary` wired into the session summary.
