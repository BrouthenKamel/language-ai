# UX iteration: intuitiveness audit

Method: read the code, ran `pnpm dev:mock`, screenshotted Today, Explore, Study, Triage, Scenarios, Patterns, Drills, Progress, Settings and More at 390px and 1280px, light and dark, judging as a first-time user. The mock is seeded mid-use, so the first-run state was audited from code.

## P0 (fixed)
1. **First run explained nothing.** The first screen was a percentage ring and two CTAs ("First 72 hours", "Prove it: triage 30 words") with no statement of the method. Fix: `features/onboarding/Welcome.tsx`, a three-step card (see what you know, learn the surprises, use it) plus a Spain/Italy phase choice, shown above the readable-% reveal on Today when the user is brand new. It is isolated and needs no new route.
2. **Triage was jargon with unlabeled buttons.** "Triage Free Words", "Obvious" and "Surprised me" gave no hint of the task, and the "Free 86" badge was never explained. Fix: renamed to "Word check", buttons "New to me" and "I knew it", an instruction line for the first three cards, and a footnote explaining the badge and what happens to each verdict. Wording is consistent in Today, Study empty state and the nav.
3. **Rating buttons had no meaning.** Again/Hard/Good/Easy appeared with no context. Fix: a "how well did you recall it" line and a one-line legend. The recognize card now prompts "What does it mean? Think first, then show."

## P1 (fixed)
4. **Section names were jargon.** "Transfer Lab" is now "Patterns", "Drills" is "Practice", "Triage Free Words" is "Word check" (nav.ts labels only; routes and shortcuts unchanged). Each page has a plain one-line description (Patterns, Practice, Progress, Scenarios, Settings phase, More).
5. **Today lacked a clear next action.** The primary card stays the single obvious action; counts now read "to review" rather than "due", the stat tile reads "words to check", "Continue" became "Also today" with an "optional" note, "Rule of the day" became "Pattern of the day".
6. **Drill cards** described game names, not outcomes. Pitches now say what you do ("Hear a word and say whether it is Spanish, Catalan or Italian") and why the Contrast drill is locked.
7. **More** blurbs now say what each tool is for.

## P2
- **Streak tile on Progress:** done earlier (replaced).
- **Study intro for brand-new queues:** done. A one-time, dismissible note above the first card explains recognize, listen and type it; shown only when the whole queue is new; dismissal stored in `localStorage` (`pont.studyIntroSeen`).
- **Focus-route close:** done earlier (returns to the previous page).
- **Entry points to Word check:** reduced. Removed the "Word check first" buttons from Pack (they opened the global check, not a pack-scoped one) and the per-subtheme "Check these words" buttons from Theme. Remaining entries: Today, Study empty state, and the single link in the Theme sidebar. Today was not touched here (owned elsewhere), so merging its tile and empty state is still open.
- **Command palette and shortcut sheet wording:** done earlier.
- **Scenario CEFR chips:** the briefing now says what the level means (for example "A1 is beginner on the CEFR scale"); the list subtitle still explains A1.
- **Report an issue:** More now opens the shared in-app `FlagSheet` (`components/FlagSheet.tsx`, also used on concept pages). The backend accepts a new `general` flag target type (`schemas/misc.py`, covered in `test_flags`); no migration needed since the column is a free string.
- **"Readable" vs "free" wording:** unified earlier.
- **Parallel on mobile (added):** below 1024px the table, concept matrix and sentence stack list the learning languages first in phase order, then known languages (`hooks/useLangOrder.ts`); desktop stays known then targets. The Meaning column is narrower on mobile (emoji hidden) so two target columns show at 390px.

## Verification
`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass. E2E selectors in `e2e/learn.spec.ts` were updated for the new triage button labels; e2e needs the backend and was not run.
