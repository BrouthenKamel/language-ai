# Pont docs

Keep this folder small. Every file here describes **how the app is now**, not a moment in time. Reviews, audits and build reports belong in pull requests and git history, not here.

| Folder | File | Read it when you… |
|---|---|---|
| `product/` | [WALKTHROUGH.md](product/WALKTHROUGH.md) | want the illustrated tour of the app (screenshots + 1-minute video) |
| | [DESIGN_SPEC.md](product/DESIGN_SPEC.md) | change UI: principles, tokens, screens, signature moments |
| `engineering/` | [API_CONTRACT.md](engineering/API_CONTRACT.md) | touch the API or the typed client |
| | [DECISIONS.md](engineering/DECISIONS.md) | wonder why something is the way it is |
| `content/` | [GUIDE.md](content/GUIDE.md) | author or review concepts (standards, checklists, workflow) |
| | [THEMES.md](content/THEMES.md) | decide which theme a new concept belongs to |
| | [examples/](content/examples) | need a golden concept or scenario (also used by backend tests) |
| (root) | [ROADMAP.md](ROADMAP.md) | want the known gaps and next steps |

Deployment and local setup live in the root [README](../README.md).

## Maintenance rules
1. **One home per fact.** Link instead of copying.
2. **Update in the same PR as the change.** A UI rename updates DESIGN_SPEC and regenerates the walkthrough (`cd frontend && pnpm walkthrough`); an endpoint change updates API_CONTRACT.
3. **No dated reports.** Put findings in the PR description. If a finding is still open, add it to ROADMAP.md; when it ships, delete the line.
4. **Delete, don't archive.** Git history is the archive.
