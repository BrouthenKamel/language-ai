# Pont: Design Critique v1 (live data)

Reviewer: product design. Implementer: frontend (and some backend). Date: 2026-12-06.
Basis: `docs/DESIGN_SPEC.md`, the product plan, screenshots of every route on real data (390×844 and 1440×900, light and dark), and scripted runs on the live stack: first run → Signature A → triage 12 → Today → Study (recognize, listen, produce with sibling, close and wrong answers) → summary → scenario `es_cita_previa_tie` with one wrong choice → decoder, minefield, spot → ⌘K, `?`, pack, 404.

Overall: the visual system is close to spec and often beautiful. The concept page on desktop, the scenario stage and the interference panel all feel like the product we designed. The problems are in the **joins**. Screens are each fine, but the loop between them gives wrong numbers, dead ends, and repeated cards. Fix the loop before any more polish.

Spec references are written §n. Tokens are from `tokens.css`.

---

## 1. The three biggest experience problems

### 1.1 The first-run loop breaks at the hand-off back to Today

What a new user sees, step by step:

1. **Today** shows Signature A: "22% of everyday Spanish is already readable". This is the product's thesis, and the number undersells it. It counts only `free` (≥75) words. The contribution bars read "FR 68 / EN 10 / AR 9" with no unit, and those counts don't visibly add up to 22%.
2. **Prove it** opens triage (good). The user triages 12 words: 6 "Surprised me", 6 "Obvious". At item 10 the interstitial says "10 more Spanish words you already had", even though only 5 were "Obvious".
3. The user goes back to **Today**. It says **"Nothing due. Go outside and use it. Or: 1320 Free Words are waiting"**, even though 15 new cards are sitting in the queue. The cause is that Today shows `stats.newToday`, and that field counts new cards *first reviewed today*, not new cards *available*. So the user who just did exactly what we asked gets told there is nothing to do. They have to find Study themselves.
4. After a study session, Today shows the opposite error: "15 due · 15 new". Those 15 "new" cards are the ones just studied.
5. "1320 Free Words" is the whole untriaged inventory (traps and genuinely new words included). It is neither "free" nor an inbox anyone will clear.

**What to change:** Today needs one explicit state machine that always offers exactly one next step (P0-1, P0-2). The 72-hour pack should be a first-class entry point for someone who starts from zero, not a secondary button.

### 1.2 Study repeats the same word instead of teaching the bridge

Learning 6 words in triage created **15 cards** in this order: 6× recognize, then 6× listen of the same words, then 3× produce of the same words. So the user meets *formulario* three times in about two minutes. The produce card comes 30 seconds after the recognize card has already shown the answer, so it tests short-term memory, not recall. A daily limit of 15 new cards also works out to only 5 words a day.

Other problems in the same flow:
- On mobile, the listen card says "What does it mean? replay slow". The key hints are hidden, so "replay slow" is leftover text with nothing to tap.
- The rating bar shows no intervals.
- "Close" verdicts show no letter diff.
- The summary loses any cards rated before the user left and re-entered the session ("7 cards in 1 min" after 15 reviews).
- The bridge is barely present on reveal (for example "EN no ⌒ no").

**What to change:** stagger card kinds over time, interleave concepts, and make the reveal carry the bridge (P0-3, P1-9, P1-10).

### 1.3 Triage, study, scenarios, drills and the lab are islands

Nothing feeds the next thing:
- A scenario has key phrases and linked concepts, but there is no "Study these" in the briefing or at the end. The run is only saved if the user taps "Save & next". The success line says "You got your café con leche" **for every scenario**, including the TIE appointment.
- Concept pages don't mention the scenarios they appear in.
- The decoder's distractors are random words ("postre", "sexo", "carril bici") plus the unchanged source word, so it tests nothing. Items jump between rules, so Signature D (3 correct in a row on one rule) can never fire.
- Rules in the lab say "explains 0 words".
- The Contrast drill doesn't exist, so interference cards lead nowhere.

**What to change:** every end screen hands off to a next step that makes sense (P0-4, P0-5, P1-14, P1-16, P1-17).

---

## 2. Punch list

Each item gives the screen, the element, what's wrong, and the fix. File hints are in `code`.

### P0: broken loop or wrong information (do first, in order)

1. **Today counts** (`routes/Today.tsx:54,78,81`). `newToday` is "first reviewed today". **Fix:** show `queue.dueCount` and `queue.newCount` (new cards available now, already capped by the daily limit) from `GET /srs/queue?lang=&limit=1`, or add `newAvailable` to `/srs/stats`. The review card reads `{due} due · {newAvailable} new`, and minutes = (due + new) × 15s. The tab-bar badge uses the same sum.

2. **Today state machine + Study empty state.** Use exactly one primary CTA per state:

   | State | Condition | Primary | Secondary |
   |---|---|---|---|
   | First run | 0 cards, 0 triage | Signature A, "Start with First 72 hours: add 10 words" (POST `/srs/cards` for the 10 highest-frequency `first_72h` concepts, then go to `/study`) | "Prove it: triage 30 words" |
   | Queue ready | due + newAvailable > 0 | "Start review ⏎" | Free Words tile |
   | Queue empty, untriaged words left | | "Triage 30 Free Words" | Continue rows |
   | All clear | | EmptyState "Nothing due. Go outside and use it." | "Next scenario: {title}" |

   Study's empty state (`routes/Study.tsx`, the `items.length === 0` branch) follows the same rules. A brand-new user sees the h2 "Your queue is empty, because you haven't started yet.", body "Start with First 72 hours: 10 words for landing, SIM and keys.", primary [Add 10 words], secondary [Triage Free Words]. Never show a bare "Nothing due." to someone with 0 cards.

3. **Study queue composition** (backend `srs` queue). Three rules:
   - (a) A "learn" verdict creates the **recognize** card only.
   - (b) The listen and produce cards unlock after the first review rated ≥ Good, and become due no earlier than the next day.
   - (c) At most one card per concept per session (bury siblings until tomorrow).
   - (d) Interleave: never two cards of the same concept in a row, and order new/review by alternating 1 new : 3 review when reviews exist.

   With this, a daily new limit of 15 means 15 words.

4. **Scenario ending headline** (`ScenarioPlayer.tsx`, `head`). "You got your café con leche." is hard-coded. **Fix:** use `scenario.outcomeEn[outcome]` if the content has it. Otherwise use these fallbacks: success "Done. You got what you came for.", partial "You got there, with a detour.", fail "That one got away. Try a different line?". The café line stays only for the café scenario.

5. **Scenario run persistence.** POST the run automatically when the ending node is reached (a `useEffect` on `ended`, guarded by a ref). The buttons then become [Replay] (secondary: reset state, no `location.reload()`) and [Next scenario →] (primary: the next not-yet-run scenario in the same context, falling back to the list). Add a FocusHeader with ✕ to the ending screen. It currently has none.

6. **Interference panel** (`features/study/Verdict.tsx`).
   - (a) It renders "el **el** formulario" because `expected` already contains the article and `Word` adds it again. Pass the lemma only. The same fix applies to the summary line and the "Contrast card added" line.
   - (b) The note shown was the ES↔IT note ("formulario (ES) vs modulo (IT)…") when the user typed **Catalan**. Pick the divergent/false-friend link where `{a,b} == {focus, sibling.lang}`. If none exists, use "{SiblingName}: {given} · {FocusName}: {expected}."

7. **Shortcut sheet is wrong for triage** (`ShortcutSheet.tsx`). It lists "Known ←" and "Learn →", but the code does → = Obvious/known and ← = Learn. It also lists Undo as `Z`, while the spec says `u` (both work). Fix the rows to "Obvious (known) → / k", "Surprised me (learn) ← / j", "Undo U".

8. **Triage copy honesty** (`routes/Triage.tsx`).
   - (a) The interstitial counts every verdict. It should count `known` only, firing every 10 known: "10 more Spanish words you already had."
   - (b) The end of a 30-item batch says "Inbox zero" while 1,290 words remain. Show "Inbox zero." only when `remaining == 0`. Otherwise show the h1 "Batch done." and the body "{k} you already had · {l} to learn." Primary: "Study the {l} new words" (hide it if l = 0). Secondary: "30 more".
   - (c) "Your French has done a lot of the work." should name the top `via` language of the known words in the batch.

9. **Listen card on mobile** (`Study.tsx`, listen branch). The `Kbd` elements are hidden below `lg`, which leaves "replay slow" as plain text. Render two ghost buttons (44px tall, `--r-md`, 8px gap): [↻ Replay] and [0.75× Slow]. Key hints `R` and `S` appear inside them on `lg` only. The prompt line becomes "What does it mean?".

10. **Decoder distractors** (backend `drills/decoder`). There must never be unrelated random words. Each item should have:
    - the correct form;
    - a **sibling** form of the same concept (e.g. CA *reclamació*);
    - a **half-applied rule** (stem unchanged, ending changed, or the accent missing: *reclamacion*, *réclamación*);
    - the **unchanged source word** (only if it differs from the target).

    Also deliver items in rule blocks of 3–4 consecutive items on the same rule (10 items = 3 rules). Signature D depends on this.

11. **Signature A honesty and units** (`SignatureA.tsx`, `/progress`).
    - Ring: two-tone, with the `free` segment in `--olive` followed by the `bridge` segment in `--sea`. Number: free% in `display-num`.
    - Line: "of everyday Spanish you can read at sight. **{free+bridge}%** with one rule or anchor." (the second number in `--sea-text`, 600 weight).
    - Contribution bars: label them "{n} words" and scale them to the readable total.
    - Use the same integer rounding on Today and Progress. Progress currently shows 22.4% and Today 22%.

    Backend: add `bridgeWordsPct` to `progress.byLang`. Example from real data, Paperwork: free 23, bridge 31, new 18, trap 2. That is 31% at sight and 73% reachable, which is the story we want to tell.

### P1: spec gaps that hurt comprehension

12. **Concept, mobile: the bridge is below the fold and a sibling trap takes the hero slot.** On *aceite* in Spain phase, a full pink "aceto ≠ aceite" callout (an **IT** trap) sits under a word badged FREE 85. **Fix:** show the full FalseFriendCallout above the strip only when `ff.lang == focus` or the trap is known→focus. A trap that belongs only to a sibling renders as one row *inside* the sibling strip, under that sibling: the `triangle-alert` icon at 14px in `--danger`, the text "Trap: IT *aceto* = vinegar", 13px, with no tint block. "YOU ALREADY KNOW" then comes into view without scrolling at 844px.

13. **Concept, desktop: Learn / I know it are below the fold** (y≈890 at 900px). Make the right rail `position: sticky; top: 72px`, and put the action pair as the **first** rail block (gap 8px, 44px buttons, `[L]` and `[K]` key hints). The "L" key hint is also missing on "Learn this".

14. **Concept: add "Appears in".** Add a rail/section after NOTE titled "IN SCENARIOS": rows with emoji, title and a `small --muted` context, linking to the briefing. The data is in `scenario_concept`.

15. **Breadcrumbs.**
    - Desktop: the header shows "Explore ›" with a dangling chevron, and the page repeats "food › Staples" using the theme **slug**. Header: "Explore › Food & groceries › Staples" (theme title, chevrons only *between* items). Remove the in-page crumb at ≥1024.
    - Mobile: keep the in-page crumb, but use titles.

16. **ConceptRow, mobile** (`ConceptRow.tsx`). It truncates into "docu… · docu… — doc…", which is unreadable. It also shows the label twice (an icon circle plus a chip) and a select radio on every row.
    - Line 1: emoji 20px + `word` 19px + TransferBadge on the right.
    - Line 2: the gloss, `small` in `--ink-2`, 1-line ellipsis.
    - Line 3, only when it differs from the focus form: "● CA documentació · ● IT documento", 13px Fraunces, `--muted`.
    - Remove the duplicate icon circle. Show the radio only in select mode (`x` or a long-press).
    - Rows are 64–72px tall.

17. **ConceptRow, desktop.** The gloss column is starved ("— do…") and the sibling columns have no language labels. Use `grid-template-columns: 28px minmax(200px,1.3fr) minmax(130px,1fr) minmax(130px,1fr) minmax(180px,1.3fr) 96px` with a sticky caption header row (blank, "● ES", "● CA", "● IT", "MEANING", blank). The gloss should get 1–2 lines, not an ellipsis at 3 characters.

18. **Theme page filter bar.** The label chips (Free / Bridge / New / Trap, with counts) are missing, and the bar doesn't stick. Make it 48px, sticky under the header, `--paper` at 92% with 12px blur. Empty copy: "No traps in {theme}. Rare, enjoy it."

19. **Explore cards.**
    - Theme card: the three 3px bars are unlabeled except ES. Label every bar (`LangDot` + code, 11px), or show only the focus bar.
    - Pack card: the 3px progress bar at the bottom is missing.
    - Desktop pack row: it is clipped with no affordance. Add a 48px right-edge fade mask (`mask-image: linear-gradient(to left, transparent, #000 48px)`) and ‹ › 32px buttons, or wrap it into the auto-fill grid.

20. **Scenario briefing: Start is below the fold** (mobile and desktop). Mobile: a sticky bottom bar above the tab bar with [Study key phrases] secondary and [Start] primary, both 52px. Desktop: put the same pair under the h1. Add a "WORDS YOU'LL MEET" block (ConceptRows from `scenario_concept`) with "Add {n} to study". Shorten the setting text to `sentence` 18/28px non-italic in `--ink-2`. A 6-line italic paragraph in Fraunces is heavy.

21. **Scenario list.** In Spain phase, Barcelona is listed first. Order: Madrid, Barcelona, Italy (Italy phase: Italy, Madrid, Barcelona). The Segmented filter (All / Spain / Barcelona / Italy) is missing. Run state: show the score ring at 16px once a run exists.

22. **Scenario player header.** The 3px progress bar gets squeezed to about 24px by the title. Put the progress bar full-width under the 56px header (like Study) and truncate the title with an ellipsis. Repair choice: when a repair node has only one choice, still show the feedback chip "Repaired." in olive after it.

23. **Scenario ending content.**
    - The culture note repeats the briefing. Replace it with a "YOUR DETOUR" block: the wrong choice, its feedback, and the repaired line.
    - Make the path dots tappable (they scroll to or show the line).
    - Add [Add all to study] under the key phrases (POST `/srs/cards`).

24. **Study "close" verdict.** Render the letter diff: missing letters as saffron 2px underlines and extra letters struck through in `--muted`. Example: "Close. **café** (you typed caf_)".

25. **Rating bar intervals.** Show "<1m / 6m / 2d / 8d" in 12px `--muted` under each label. Add `intervals: {1..4: seconds}` per item to `/srs/queue` (py-fsrs can preview them).

26. **Study summary.**
    - Keep results across leave and resume of the same day's session, or label it "this sitting".
    - Mix-up sentence: "You mixed up *formulario* (ES) and *formulari* (CA). We've made a card for that." (expected first, both without articles).
    - Add the "BRIDGES YOU USED" chips (top 3 `via` and rules among the reviewed cards).

27. **Contrast drill (missing).**
    - Hub card enabled when ≥1 interference pair exists. Otherwise the copy is "Unlocks after your first sibling mix-up."
    - Item: the EN gloss as h2, two forms side by side (56px buttons, Fraunces 22px) with their LangDots hidden, and the prompt "Which is Spanish?". Keys 1/2.
    - Feedback reveals the dots and codes, the 2px left border in the sibling's colour (the interference visual language), and the divergent note.
    - Source: `srs_review.interference_lang` pairs first, then divergent links in themes the user has studied.

28. **Minefield feedback has no verdict.**
    - Add a headline above the callout. Correctly flagged: "Good catch. It's a trap.". Missed: "That one's a trap." (neutral `--surface-2`, never red). Correct sentence: "Right, nothing wrong there.".
    - Underline the suspect word in the sentence with a 1px dotted line in `--border-strong`, as the spec says.

29. **Spot the language.**
    - The buttons read "● CA CA Catalan". Make it "● CA  Catalan" (LangDot with its code, then the name).
    - After the answer, highlight the giveaway letters in the sentence with the language tint (e.g. *estac**ió***).

30. **Decoder feedback.**
    - Replace the 6-line paragraph with the visual rule `réclama|tion → reclama|ción` (JetBrains Mono 15px, changed segment in `--sea-text`) plus at most 2 sentences.
    - The rule chip wraps inside "-\ntion": add `white-space: nowrap` to mono tokens.

31. **Lab, sound rules.**
    - Hide coverage when it is 0. Ideally fix coverage: "English -ism → -ismo" can't explain 0 of 1,332 words.
    - Drop the redundant "en English": use `fr -té → es -dad` in mono plus the title.
    - Add one example per row (`université → universidad`, 13px `--muted`).
    - Show reliability as the specced 5-dot meter.

32. **Lab, Al-Andalus.**
    - Dedupe by etymon: *hasta*, *hasta luego* and *hasta mañana* become one *hasta* row with "also in: hasta luego, hasta mañana".
    - Add the transliteration and EN gloss under the Arabic (13px `--muted`).
    - Sort "kept by all three" first, as the spec says.
    - Content: the *naranja* ledger shows CA and IT as Latin, but *taronja* and *arancia* are both Arabic-derived. Ask a content reviewer to audit the ledger.

### P2: polish

33. **Empty-state arch reads as a stalled spinner** (Study, Progress, Today, error states). The faint half-ring looks like a loader. Replace it with a 40×24 bridge glyph: an arch, two 1.5px piers and a deck line, stroke `--border-strong`, never animated outside first boot.

34. **Progress.**
    - With 0 studied, the BY THEME block shows twenty rows of "es 0 ca 0 it 0". Collapse it to one line: "Study a theme to see it here."
    - Heatmap: on desktop it fills half the card. Size the cells to the card width (18 columns, 3px gap).
    - Retention "—": show "after 10 reviews" in `small` instead.

35. **Triage card.**
    - Hide the concept emoji until reveal. It gives away the meaning (📋 formulario).
    - The reveal bridge "○FR formulaire ⌒" ends on nothing. Append the target ("⌒ formulario") and a rule chip when one matches.
    - Add the 4s Undo toast after each verdict (§6.7).

36. **Desktop duplicate search.** The sidebar search and the header ⌘K pill appear together at ≥1024. Drop the header pill when the sidebar is visible.

37. **⌘K results.**
    - A known-language hit shows only "huile FR" and the gloss. Show the bridge: "huile FR → ● aceite · ● oli · ● olio".
    - The input draws a second focus frame inside the palette. Remove the inner ring, since the palette is the focus container.

38. **Unknown pack route** (`/pack/bad`). It shows "Something broke on our side." Use 404 copy instead: "This pack wandered off. Back to Explore."

39. **Mobile sibling strip.** The CA and IT words render in their language colour. The spec (§6.5) says the word stays in `--ink` and the colour lives on the dot. The "different root" chip repeats on both CA and IT. Show it once, as the git-fork line under the strip, which already exists.

40. **Rule of the day:** "1 words". Pluralise.

---

## 3. Signature moments: the remaining spec to build

### A. "You can already read X%" (built; correct it)
P0-11 covers the two-tone ring, units and rounding. Also:
- Run the count-up only when the card enters the viewport (IntersectionObserver).
- Start the contribution bars at 1500ms (done).
- The end of the *first* triage batch reuses the card (present) with the caption "AFTER YOUR FIRST BATCH" and a delta line: "+{k} words confirmed. Readable now: {pct}%".

### B. The Arabic loan reveal (not built)
- **Trigger:** Concept page where `etymology.sourceLang === "ar"`, first view per concept (`localStorage pont.sigB.<conceptId>`). Also on the Recognize reveal for loans (every time, without the line).
- **Data needed:** the Arabic article detection. The AR form starts with `ال`. The transliteration starts with `al-` or a sun-letter assimilation `a[tdrzsšṣḍṭẓln]-`. Compute `articleTranslit` (e.g. `az-`) and `targetPrefix`: the target lemma's leading `al` or `a` when it matches (aceite → `a`, almohada → `al`, azúcar → `a`). If there is no prefix match (hasta, barrio), skip the morph and show only the highlight and the line "From Arabic {translit}."
- **Desktop sequence** (hero in the left column, bridge panel in the right rail):
  1. t=0: the AR row renders first (it already does) with the Arabic in Naskh **28px**, `vocalized` if enabled.
  2. t=200ms: `articleTranslit` gets a `--saffron-tint` background wipe, left→right, 200ms.
  3. t=400ms: an SVG overlay (absolute, `pointer-events:none`, covering the page grid) draws a cubic path from the bottom-centre of the `[data-anchor=ar-article]` span to the bottom-centre of `[data-anchor=hero-prefix]` (the `a` of aceite, which also gets the same tint). Stroke 1px `--saffron`, `stroke-dasharray = length`, dashoffset length→0 over **600ms** `--ease-out`. Measure with `getBoundingClientRect` and recompute on resize. Remove it on scroll more than 120px or after 4s (fade 200ms).
  4. t=1000ms: under the AR row, the copy fades in (200ms), `small --ink-2`: "The *a-* in *aceite* is the Arabic article *al-*." (italic Fraunces for the words).
- **Mobile:** the hero and the AR row are about 500px apart, so draw no line. The AR row shows an inline equation instead: `al- + zayt → a·ceite`, with `al-` and the `a` in `--saffron-tint`, 15px, same copy beneath.
- **Al-Andalus EtymologyCard:** replace the floating "←" with the same equation at 15px.
- **Recognize reveal:** the MiniBridge AR row gets a 2px `--saffron` left border, 8px left padding, and the prefix highlight.
- **Reduced motion:** highlights only, no line, no wipe.
- **Accessibility:** the SVG is `aria-hidden`, and the copy line carries the meaning.

### C. Interference catch (built; fix it)
- P0-6 fixes the double article and the wrong note.
- Verify that the first-ever Sheet fires once (`localStorage pont.sigC`) and that its copy says the sibling's name ("a real Catalan word"). The scripted run didn't capture it, so test it explicitly.
- Add the Progress counter and the Contrast drill (P1-27) so the "⇄ + 2px sibling border" language appears in 4 places, as specced.

### D. The decoder click (not built)
- **Precondition:** decoder items arrive in rule blocks (P0-10), and each item carries `ruleId`, `ruleTitle` and `unlockCount`. `unlockCount` is the number of concepts the rule matches in the focus language that are neither known nor carded. Backend: compute it from `rule_example` plus the regex over the lexemes.
- **State:** `streak[ruleId]` resets on a wrong answer or a rule change.
- **On the 3rd consecutive correct answer on the same rule** (after the olive feedback, at +300ms):
  - The rule chip, a `motion.div layout`, expands in place over 320ms `--ease-in-out` to `-té → -dad · you've cracked it · 34 more words unlocked`.
  - "you've cracked it" is Inter 600 in `--olive-text`. The number rolls from 0 to `unlockCount` over 600ms (tnum, `--ease-out`). The chip background goes `--sea-tint` → `--olive-tint`.
  - It holds for 1.6s, then collapses (320ms). While expanded it is a Link to `/lab/rules/:id` (focusable, Enter opens it).
  - It fires once per rule per session. No sound, no confetti.
  - `aria-live="polite"` announces "Rule cracked: 34 more words unlocked."
- **Reduced motion:** the text swaps instantly, with no roll and no width animation.
- **End screen:** list the rules cracked as chips, each with a "Decode 10 more" link.

### E. Phase switch (not built)
- **Entry points:**
  - the Settings Segmented control;
  - ⌘K commands "Switch to Italy phase" / "Switch to Spain phase";
  - the sidebar phase chip, which becomes a button opening a 2-option popover;
  - a new key `Shift+P`, added to the `?` sheet.
- **State:** `phase` sets `phaseOrder` (Spain: es·ca·it, Italy: it·es·ca). Focus follows the first target unless the user pinned focus in Settings.
- **Animation:** every tri-form container renders its children from `phaseOrder` with a stable `key={lang}` and `motion` `layout` (FLIP), `transition={{ duration: .32, ease: [.65,0,.35,1] }}`. That covers the concept desktop tri-column, the mobile sibling strip, the ConceptRow sibling columns, the sidebar chip, the Settings order preview and the Theme page title line.
  - The third target animates `opacity: .7` and the newly leading one goes to 1.
  - The concept hero word crossfades (200ms) to the new focus form.
  - The Today greeting changes language.
- **Toast** (z 60, 4s): Italy: "Benvenuto in Italia. Italian leads now." Spain: "Bienvenido a España. Spanish leads now."
- **Reduced motion:** instant reorder, toast only.
- **Test:** open `/concept/food.oil` on desktop, press `Shift+P`, and check that the columns read IT·ES·CA, the CA column is at 70% and the hero shows "l'olio".

---

## 4. Bugs seen

| # | Where | Bug | Evidence / fix |
|---|---|---|---|
| 1 | Today | "Nothing due" while 15 new cards are queued. After the session it shows "15 new" for cards already studied | `stats.new_today` = first reviewed today (`services/stats.py:39`). See P0-1 |
| 2 | Scenario end | "Done. You got your café con leche." for every scenario | `ScenarioPlayer.tsx` `head`. See P0-4 |
| 3 | Scenario end | The run is saved only when "Save & next" is tapped. Replay does `location.reload()` | See P0-5 |
| 4 | Study interference | "el el formulario". The note is about IT when the user typed CA | See P0-6 |
| 5 | `?` sheet | Triage arrows reversed. Undo listed as Z | See P0-7 |
| 6 | Triage | "10 more … you already had" counts learn verdicts too. "Inbox zero" shows with 1,290 remaining | See P0-8 |
| 7 | Study listen (mobile) | Leftover text "replay slow" with no controls | See P0-9 |
| 8 | Study queue | The same concept appears ×3 (recognize, listen, produce) in one session. 15 cards from 5 words | See P0-3 |
| 9 | Study summary | Counts only the cards since the last page entry | See P1-26 |
| 10 | Decoder | Random unrelated distractors. Rules interleave, so D can't trigger | See P0-10 |
| 11 | Progress vs Today | 22.4% vs 22% | See P0-11 |
| 12 | Lab rules | High-reliability rules show "explains 0 words" | Coverage computation. See P1-31 |
| 13 | Lab Al-Andalus | Duplicate rows (hasta ×3). *naranja* ledger wrong for CA/IT | See P1-32 |
| 14 | Lab divergences | The *certificado* row (cognate in all three) carries an unrelated note about Arabic *shahāda* | Content: remove it or move the note to the AR etymology |
| 15 | `/pack/<bad id>` | Generic "Something broke" instead of 404 copy | See P2-38 |
| 16 | Today rule of the day | "1 words" | See P2-40 |
| 17 | Concept breadcrumb | Theme slug "food" shown instead of the title. Desktop header has a dangling "Explore ›" | See P1-15 |
| 18 | Spot | Language code printed twice ("● CA CA") | See P1-29 |
| 19 | Produce card *no* | The EN prompt "no" equals the answer | Skip produce cards where `glossEn` normalised == the target lemma (or prompt with FR/AR only) |
| 20 | Console | One 404 resource on load of drills/desktop routes | Find it in the network tab (probably a missing audio or icon asset) and fix or suppress it |

---

Suggested order of work: P0-1, P0-2, P0-3 (one PR: "the loop"), then P0-4 to P0-9 (copy and quick bugs), then P0-10 and P0-11 (backend and content), then P1 in numeric order, then signature moments B, E, D.
