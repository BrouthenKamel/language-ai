# Roadmap and known gaps

Open items only. Delete a line when it ships.

## Content
- **Native-speaker review.** IPA, Arabic harakat and Catalan were reviewed by models, not humans. Use the in-app *Report an issue* (stored in `content_flag`) while studying.
- **Scenario depth.** Scenarios are 8–11 nodes and some repair turns are generic. Worth a richer rewrite.
- **Coverage.** Lighter themes: travel, work, money. See [content/GUIDE.md](content/GUIDE.md) to grow them.

## Product
- **Today** still has more than one entry point into Word check; merge into a single "Check new words" action.
- **Auth.** Single-user, no login. Before sharing the URL widely add a password gate or real auth (the schema is already keyed by `user_id`).
- **Pack progress bars**, Word check undo with server rollback, and `/srs/summary` in the study summary.
- **Offline.** Offline-first sync and a pack-scoped Word check.

## Engineering
- **CI.** None (dropped by choice). Quality gates run locally: `make test`, `make lint`, `make validate`, and in `frontend/` `pnpm lint && pnpm test && pnpm build && pnpm e2e`.
- **Scenario run** is only saved on "Save & next", not when the ending is reached (`ScenarioPlayer.tsx`).
- **Pluralisation** in a few strings ("1 words").
