# QA report

Suite: `frontend/e2e` (Playwright, projects `mobile` 390x844 and `desktop` 1440x900, 23 specs x 2 projects). Run with `pnpm e2e` in `frontend/` against the live stack (`E2E_BASE_URL`, default http://localhost:8080). Global setup runs `docker compose exec -T api python -m app.cli reset-user`, and each test resets user state again. `/api/v1/audio` is always stubbed with `{url:null}`, and `api.elevenlabs.io` is aborted, so no credits are spent.

Last run: 43 passed, 3 skipped (2 `test.fixme`, 1 keyboard-only test skipped on mobile), 0 failed.

## Backend

No backend bugs found by the suite. Added `python -m app.cli reset-user` (+ `backend/tests/test_cli.py`). Note: at the time of the last `make test`, `test_srs_api.py::test_queue_daily_limit_and_interleave` and `::test_review_unknown_card_404_and_interference` were failing because of the in-progress card-staging work (DESIGN_CRITIQUE P0-3), not because of QA changes.

## Frontend bugs

### BUG-3 Scenario run not saved when the ending is reached
- Screen: Scenario player ending (`/scenarios/es_cafe_morning/play`).
- Steps: Start, pick the best choice at every node, Continue until "Done. ...". Then `GET /api/v1/scenarios`.
- Expected: run POSTed on reaching the ending (`lastRun.score` = 100); DESIGN_CRITIQUE P0-5.
- Actual: `lastRun` stays `null`; the run is only saved via "Save & next". The backend `POST /scenarios/{id}/runs` works (verified with curl).
- Suspect: `frontend/src/routes/ScenarioPlayer.tsx` (end screen, `useScenarioRun` mutation only on button click).
- Test: `play.spec.ts` "run is persisted automatically at the ending" (`test.fixme`).

### BUG-4 Card staging not reflected in tests/UI (informational)
`produce`/`listen` cards currently exist immediately after "learn". The study specs adapt (`test.fixme` if the needed kind is not available right after learning, so they must be re-pointed at a time-travel helper once staging lands: produce cards will need `due` forced via SQL).

### BUG-5 Today ring vs Progress rounding
Today ring shows an integer (`22%`/`21%` while counting up) while Progress shows `22.4%` for the same value (DESIGN_CRITIQUE P0-11). The test only asserts the settled integer matches `Math.round(aria-label)`.

### BUG-6 Copy: "explains 1 words", "1 words" (Lab rules list, Today rule of the day). Needs pluralisation.

### BUG-7 Mobile choices expose no number in the accessible name; desktop does ("1 text"). Specs match both; harmless, but button names differ per breakpoint.

## a11y (axe, wcag2a/aa/21aa; serious/critical only)
Raw output is in `frontend/test-results/a11y-<project>-<page>-<theme>.json`; set `A11Y_STRICT=1` to make the specs fail on these. Study had none; all findings are `color-contrast` (serious).

| Page | Theme | Findings |
|---|---|---|
| Today | light (desktop) | `.lowercase` text (1) |
| Today | dark (mobile) | a `<p>` (1) |
| Concept | light | transfer badge number `.tnum.opacity-70` inside `bg-olive-tint` "Free - 85" (7-11 nodes), `.lowercase` label, `.line-through` text (mobile) |
| Concept | dark | same badge `.opacity-70` on olive tint (1-7 nodes) |
| Settings | light + dark | `.mt-3 > .opacity-50.font-semibold` (disabled-looking text at 50% opacity, 1 node), `.lowercase` (light desktop) |
| Study | both | none |

Root causes: `opacity-70`/`opacity-50` on text (TransferBadge, Settings order hint), and `muted` text on tinted backgrounds. Fix by using a solid token with >= 4.5:1 contrast instead of opacity.
