# Pont walkthrough

A guided tour of Pont for new users and for anyone evaluating the product. Every screenshot below is generated from the app's mock data by `cd frontend && pnpm walkthrough`, so this page can be refreshed whenever the UI changes.

[![Watch the 1-minute tour](../../frontend/public/onboarding/tour-poster.jpg)](../../frontend/public/onboarding/tour.mp4)

*Click the poster to play the 1-minute tour (mp4, no sound). Inside the app it also lives on the first-run Today screen and under Settings, "Watch the 1-minute tour".*

## The idea

You already speak English, French and Modern Standard Arabic. Pont teaches **Castilian Spanish, Catalan and Italian** by building a bridge from those languages instead of starting from zero. Most new words look like something you know (a French cognate, an Arabic loan such as *aceite* from *az-zayt*, or a regular sound change like French *-té* to Spanish *-dad*), so Pont shows you the connection first and only asks you to memorise the surprises. The three targets are learned **in parallel, as siblings**: one Romance core with three surface forms, so you see where they agree and where they trap each other. There are no streaks, points or mascots. The tone is calm and editorial.

## Step by step

### 1. Start on Today

![First-run Welcome](walkthrough/01-welcome.png)

**What you see.** On your very first visit, a Welcome card with the tour video, the three-step method, and a choice of phase (Spain: Spanish and Catalan; Italy: Italian).
**What to do.** Press play if you want the minute-long overview, pick your phase, then follow the three steps below.
**Why it works.** Knowing the method before you start removes the "what am I supposed to do here" problem. The phase only decides which language leads; you can change it any time in Settings.

![Today, once you have started](walkthrough/02-today.png)

Afterwards Today becomes a single clear next action: your reviews and new cards for the day, an estimate of the minutes, how much of your focus language you can already read, and optional extras (a conversation, a word pack, the pattern of the day).

### 2. Explore: see what you already know

![Explore](walkthrough/03-explore.png)

**What you see.** Themes (food, home, admin and more) and survival packs such as *First 72 hours*.
**What to do.** Open a theme or pack and tap a word.
**Why it works.** Starting from situations you will actually meet gives every word a reason to exist.

![A concept page](walkthrough/04-concept.png)

**What you see.** One word, **el aceite**, with its meaning, a *Readable* badge, its Catalan and Italian siblings, and a "You already know" list showing exactly which of your languages helps (here the Arabic *az-zayt* and the French *huile*). A note warns that Catalan kept the Latin word.
**What to do.** Read the bridge, tap the speaker to hear it, and scroll to see example sentences.
**Why it works.** You recognise the word through a language you already own, which is faster and stickier than rote memory.

### 3. Compare all six languages side by side

![Concept page, Parallel view](walkthrough/05-concept-parallel.png)

Flip the **Layout | Parallel** switch on any concept page to see the word and its example sentences in all six languages at once.

![The Parallel table](walkthrough/06-parallel.png)

**What you see.** The **Parallel** page: a table of concepts with columns for English, French, Arabic, Spanish, Catalan and Italian, plus filters such as "Targets diverge" and "False-friend traps".
**What to do.** Choose which languages to show, filter, and scan across a row.
**Why it works.** Seeing six forms together makes the regularities obvious and surfaces the traps, such as the *trap* chip on rooms and keys.

### 4. Word check: only surprises become cards

![Word check](walkthrough/07-word-check.png)

**What you see.** A word with a badge that says how much it resembles French, English or Arabic.
**What to do.** Look at the word, tap to check the meaning, then answer honestly: **I knew it** (it was obvious) or **New to me**.

![After a few verdicts](walkthrough/08-word-check-verdicts.png)

**Why it works.** Words you can already read never become flashcards, so you spend your time on the real gaps. Each batch ends with an updated "how much of this language can I read" figure.

### 5. Study: a few minutes a day

![Study](walkthrough/09-study.png)

**What you see.** One card at a time, in three kinds: recognise, produce (type it) and listen.
**What to do.** Think first, tap **Show**, then rate how well you recalled it.

![Study, answer revealed](walkthrough/10-study-revealed.png)

**Why it works.** Spaced repetition (FSRS) schedules each card just before you would forget it. If you type the Italian word on a Spanish card, Pont tells you that is the sibling, rather than marking it merely wrong (**sibling interference**).

### 6. Scenarios: rehearse real situations

![Scenarios](walkthrough/11-scenarios.png)

![Playing a scenario](walkthrough/12-scenario-play.png)

**What you see.** Short branching conversations (a café, a flat viewing) in Spain or Italy.
**What to do.** Pick the line you would say. A wrong choice leads to a repair turn that explains what went wrong, then you try again.
**Why it works.** You practise words in context, under mild pressure, with the failure case included.

### 7. Patterns, Practice and Progress

![Patterns](walkthrough/13-patterns.png)

**Patterns** collect the sound rules (for example *-tion* to *-ción / -ció / -zione*), false friends, Arabic loans and divergences. Learn one rule and you unlock many words.

![Practice](walkthrough/14-practice.png)

**Practice** has short drills with a stated outcome, such as hearing a word and deciding whether it is Spanish, Catalan or Italian.

![Progress](walkthrough/15-progress.png)

**Progress** shows how much of each language you can read, reviews this week, retention, a calendar of activity and your forecast. It reports; it never nags.

### 8. Settings

![Settings](walkthrough/16-settings.png)

Choose your phase and the order your known languages appear in bridges, set new cards per day, toggle IPA and Arabic vowels, and pick light or dark. **Watch the 1-minute tour** is under About.

## Desktop and dark mode

Pont is responsive and keyboard-first (press `?` for shortcuts, `Cmd/Ctrl+K` to search). Dark mode follows your system or Settings.

![Desktop: Today](walkthrough/desktop-today.png)
![Desktop: Parallel table](walkthrough/desktop-parallel.png)
![Dark mode: a concept page](walkthrough/dark-concept.png)

## Your daily routine (5 to 10 minutes)

1. Open **Today** and press **Start today's review**. This is the core habit.
2. When the review is done, run a **Word check** on 30 new words (about two minutes). Only surprises become tomorrow's cards.
3. If you have time, play the suggested **scenario** or read the **pattern of the day**.
4. Once a week, glance at **Progress** and try a **Practice** drill, especially false-friend ones.

## Glossary

| Term | Meaning |
|---|---|
| **Transfer** | Using a language you know to understand a new word, through a cognate, a loan or a sound rule. |
| **Transfer badges** | The small labels on a word: *Readable* (you can understand it at sight), *Bridge* (a connection exists but needs a nudge), and a warning when no bridge exists. The number is a 0-100 score. |
| **Readable** | A word you can already understand without studying. Readable words are skipped, never turned into cards. |
| **Word check** | The quick triage (`/triage`) where you say "I knew it" or "New to me" on unseen words. |
| **Parallel** | Showing all six languages side by side: on a concept page, and in the `/parallel` table. |
| **Patterns** | Regular sound rules and related facts (false friends, Arabic loans, divergences) in the `/lab` section. |
| **Practice** | Short drills (`/drills`): Rule Decoder, False-friend Minefield, Spot-the-language. |
| **False friend** | A word that looks like one you know but means something else, for example Spanish *burro* "donkey" versus Italian *burro* "butter". |
| **Sibling interference** | Producing the wrong sibling language (typing *olio* where *aceite* was wanted). Pont names it and records it in Progress. |
| **Phase** | Spain (Spanish and Catalan lead) or Italy (Italian leads). |
| **Scenario** | A branching conversation with repair turns. |

## Regenerating this page's media

```bash
cd frontend
pnpm walkthrough                 # screenshots and the tour video
pnpm walkthrough -- --only=shots # or --only=video
```

The script starts a mock dev server on a free port (or reuses the one in `WALKTHROUGH_URL`), drives it with Playwright, and writes `docs/product/walkthrough/*.png` and `frontend/public/onboarding/tour.{mp4,webm}` plus `tour-poster.jpg`. The first-run Welcome state comes from a mock-only flag (`localStorage["pont-mock-firstrun"]="1"`). Audio is never requested from ElevenLabs.
