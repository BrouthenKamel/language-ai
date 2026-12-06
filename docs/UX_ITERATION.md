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

## P2 (recommended, not done)
- **Streak tile on Progress** conflicts with the "no streak guilt" principle. Replace with "Words known" or "Reviews this week".
- **Study intro for brand-new queues:** a one-time tooltip explaining recognize/listen/type card kinds.
- **Focus-route close** (X) always returns to Today from Study and Triage. Returning to the previous page would be better for entries from Theme or Pack (needs `Pack.tsx`/`Theme.tsx`, owned elsewhere, to pass state).
- **Entry points to triage** are numerous (Today tile, Today empty state, Study empty state, Pack, Theme). Consider merging into one Today "Check new words" action. Theme.tsx and Pack.tsx still say "Triage first", "Triage these" and "Triage Free Words →"; they should adopt "Word check" wording.
- **Command palette and shortcut sheet** still use some old terms in places (ShortcutSheet "Triage & concepts"); check after nav rename.
- **Scenario CEFR chips (A1)** are only explained in the list subtitle; a hover or info text on the briefing would help.
- **Report an issue** in More is a bare `mailto:`; use the in-app flag used on concept pages.
- Native-language glosses of "readable" vs "free" words differ between Today ("readable"), Triage ("free") and Progress; unify.

## Verification
`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass. E2E selectors in `e2e/learn.spec.ts` were updated for the new triage button labels; e2e needs the backend and was not run.
