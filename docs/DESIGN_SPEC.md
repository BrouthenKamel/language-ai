# Pont: Design Spec v1

Owner: product design. Implementers: frontend engineers. Status: **frozen for M1–M3**. Change it only through a PR to this file.
Read alongside: `docs/API_CONTRACT.md` (data), `docs/examples/*.json` (real content).
Target: a 390px mobile PWA first, then desktop at ≥1024px. Light and warm-dark themes. WCAG AA throughout.

The feel in one line: **a beautiful dictionary that thinks like Linear.** Warm paper, serif words, quiet chrome, very fast, and keyboard-first on desktop. It never shouts, never shows a mascot, and never puts a streak guilt-trip on screen.

---

## 1. Design principles

1. **The bridge is the hero.** Every target word arrives with the path from what the user already knows: FR/EN/AR anchor → sound rule → target. If a screen shows a target word, the bridge must be one tap (mobile) or zero taps (desktop) away. We never show a bare word with only a translation.
2. **Siblings, not strangers.** ES, CA and IT appear together as three surface forms of one Romance core, in a fixed visual order set by the phase (Spain: es·ca·it; Italy: it·es·ca). Where they agree, the forms stay calm. Where they diverge, the differing letters are marked. A false friend is the only thing allowed to look loud.
3. **Calm density.** Dense like a good dictionary, never cramped. One serif display word per view. Everything else is small, sans and muted until it is needed. Use colour only for meaning (language, transfer label, verdict), never for decoration.
4. **Never punish, always repair.** No red X screens, no lives, no "wrong!" sound. A wrong answer becomes a diagnosis ("that's the Italian form"), and a wrong scenario choice becomes a repair turn. The copy explains. It doesn't scold.
5. **Instant or honest.** Interactions respond in under 100ms. Anything slower shows a skeleton with the final geometry, so nothing shifts on load. Audio always plays: if premium audio is missing, the browser voice speaks and the UI says so quietly.
6. **Hands-free on mobile, keys-first on desktop.** Mobile is used standing up in a bar or at the questura: thumb-reach targets, 44px minimum, primary actions in the bottom 40% of the screen. Desktop: every action has a key, and `?` shows them all.
7. **Adults, not players.** No XP, gems, confetti or mascots. Progress is shown as real linguistic facts ("you read 61% of Spanish already"). Delight comes from insight, not reward animation.

---

## 2. Brand

**Name:** Pont (FR/CA "bridge", IT *ponte*, ES *puente*, all from Latin *pons*). The name itself is a transfer lesson.

**Wordmark:** "pont" in lowercase Fraunces, weight 560, opsz 72, SOFT 50, tracking −0.02em. A single semicircular arch (stroke 1.5px at 24px size, colour `--accent`) spans the top of the "o" and "n", like a Roman bridge arch. The **arch motif** is reused:
- App icon: a terracotta arch over the paper-coloured initial "p", on an ink background.
- The BridgeLine connector (§5) is a small arch glyph `⌒` drawn as an SVG, 12×6px.
- Loading: the arch draws its stroke (stroke-dashoffset, 900ms, loops) as the full-page loader. Use it only on first boot; everywhere else uses skeletons.

**Voice:** a well-travelled friend who happens to be a linguist. Warm, dry, specific and brief. Uses the target languages playfully in microcopy. Never cutesy, never exclamation-heavy (at most one `!` per screen), no emoji in the UI chrome (content emoji on concepts are fine).

**Example strings (use verbatim):**
- Today, nothing due: "Nothing due. Go outside and use it. Or: 12 Free Words are waiting to be triaged."
- Session summary title: "Hecho. 24 cards in 6 min." Subline: "You confused *olio* and *aceite* twice. We've made a card for that."
- Interference verdict: "That's the Italian. Right idea, wrong sibling."
- Triage done: "Inbox zero. Your French has done a lot of the work."
- Empty search: "Nothing for "{q}" in six languages. Check the spelling, or try the French."
- Offline: "Offline. Cached audio and your queue still work."
- Audio budget hit: "Premium voice budget used for {month}. Using your device voice until the 1st."
- Generic error: "Something broke on our side. Your progress is safe." + [Retry]
- 404 concept: "This word wandered off. Back to {theme}."
- Scenario wrong choice header: "Hmm. Let's see how they react."
- Scenario end (success): "Done. You got your café con leche."
- Empty interference panel: "No sibling mix-ups yet. Give it a week of Catalan."

---

## 3. Tokens

All tokens live in `frontend/src/styles/tokens.css` as CSS variables on `:root` (light) and `[data-theme="dark"]`. Tailwind maps to them (`bg-paper`, `text-ink`, etc.). `theme: system` follows `prefers-color-scheme`. Contrast values are measured against `--paper` / `--surface`.

### 3.1 Colour: neutrals and accents

```css
:root {
  /* neutrals: warm paper */
  --paper:      #FAF7F2;  /* app background */
  --surface:    #FFFFFF;  /* cards, sheets */
  --surface-2:  #F3EEE5;  /* wells, hovered rows, input bg */
  --surface-3:  #EBE4D8;  /* pressed, selected row */
  --border:     #E4DCCD;  /* hairlines (1px) */
  --border-strong: #CFC4B1;
  --ink:        #1D1A16;  /* primary text  16.2:1 */
  --ink-2:      #4A443C;  /* secondary     9.0:1  */
  --muted:      #6E665B;  /* tertiary/meta 5.3:1  */
  --faint:      #8C8478;  /* placeholders, disabled, decorative only 3.5:1 (never body text) */

  /* accents */
  --accent:        #C8553D;  /* terracotta: fills, arch, focus moments (4.07 on paper: large/UI only) */
  --accent-text:   #A9442F;  /* terracotta text/links 5.5:1 */
  --accent-fill:   #A9442F;  /* primary button bg; white text 5.9:1 */
  --accent-tint:   #F6E3DD;
  --olive:         #6B7F3A;  --olive-text: #56682D;  --olive-tint: #EEF1E4;
  --sea:           #1F5F8B;  --sea-text:   #1F5F8B;  --sea-tint:   #E3EDF5;  /* 6.4:1 */
  --saffron:       #D9A23A;  --saffron-text: #8A6214; --saffron-tint: #F8EDD6;
  --focus-ring:    #1F5F8B;

  /* semantic */
  --success: #3F7A3A;  --success-tint: #EEF1E4;
  --warn:    #8F6410;  --warn-tint:    #F8EDD6;
  --danger:  #A3263B;  --danger-tint:  #F5DDE1;
}

[data-theme="dark"] {
  --paper:      #151311;
  --surface:    #1D1A17;
  --surface-2:  #26221E;
  --surface-3:  #302B26;
  --border:     #332E28;
  --border-strong: #48413A;
  --ink:        #EEE7DC;  /* 15.1:1 */
  --ink-2:      #CFC6B8;
  --muted:      #A39A8C;  /* 6.7:1 */
  --faint:      #7D7569;

  --accent:        #E2775C;
  --accent-text:   #E2775C;  /* 6.2:1 */
  --accent-fill:   #E2775C;  /* text on it: #151311, 6.2:1 */
  --accent-tint:   #3A221C;
  --olive:  #A3B86A; --olive-text: #A3B86A; --olive-tint: #2A3020;
  --sea:    #6FA8D6; --sea-text:   #6FA8D6; --sea-tint:   #1C2A36;
  --saffron:#E6B85C; --saffron-text:#E6B85C; --saffron-tint:#352A17;
  --focus-ring: #6FA8D6;

  --success: #86C27A; --success-tint: #2A3020;
  --warn:    #E6B85C; --warn-tint:    #352A17;
  --danger:  #F27B8A; --danger-tint:  #3A1E24;
}
```

The dark theme is **warm** (brown-black, never `#000` or blue-grey). There is no pure white text in dark mode.

### 3.2 Language identity

Targets get colour. Known languages stay quiet: they render in `--ink-2` with a hollow dot.

| Lang | Token | Light | Dark | Dot | Label |
|---|---|---|---|---|---|
| es | `--lang-es` | #B8432F (5.1:1) | #EC8169 | filled | ES |
| ca | `--lang-ca` | #8F5E12 (5.2:1) | #E3B04F | filled | CA |
| it | `--lang-it` | #27705F (5.3:1) | #5FC1AE | filled | IT |
| fr / en / ar | `--lang-known` | #6E665B | #A39A8C | hollow 1.5px ring | FR / EN / AR |

Each target also has a `-tint` for diff highlights: es `#F6E3DD`/`#3A221C`, ca `#F8EDD6`/`#352A17`, it `#E0EFEA`/`#1A2E29`.
The language code always appears **next to** the colour (LangDot + code). Colour is never the only signal.

### 3.3 Transfer labels

| Label | Meaning | Fg token (light/dark) | Bg | Icon (Lucide) | Copy |
|---|---|---|---|---|---|
| free | ≥75, you can read it already | `--olive-text` #56682D / #A3B86A | `--olive-tint` | `check-check` | "Free" |
| bridge | 45–74, reachable via a rule or anchor | `--sea-text` #1F5F8B / #6FA8D6 | `--sea-tint` | `arch` (custom SVG) | "Bridge" |
| new | <45, genuinely new | `--muted` | `--surface-2` | `sparkle` | "New" |
| trap | false friend | `--danger` #A3263B / #F27B8A | `--danger-tint` | `triangle-alert` | "Trap" |

### 3.4 Typography

Self-host the fonts (woff2, `font-display: swap`, preload Fraunces and Inter). Use variable axes.
- **Fraunces** (serif): target words, display numbers, page titles. `font-variation-settings: "opsz" <size>, "SOFT" 30, "WONK" 0`.
- **Inter** (sans): all UI. `font-feature-settings: "cv11","ss01","tnum"` (tnum only on numerals: use the `.tnum` class).
- **JetBrains Mono**: IPA, rule patterns (`-té → -dad`), KeyHints. Weight 450.
- **Noto Naskh Arabic**: all `lang="ar"` text, always with `dir="rtl"`. It is optically smaller, so it gets +2px over the equivalent Latin size, and line-height 1.7.

| Token | Font | Size / line-height (mobile) | Desktop ≥1024 | Weight | Tracking |
|---|---|---|---|---|---|
| `display-word` | Fraunces opsz 96 | 48 / 52px | 64 / 68px | 500 | −0.02em |
| `display-num` | Fraunces opsz 96 | 56 / 56px | 72 / 72px | 400 | −0.03em, tnum |
| `h1` | Fraunces opsz 48 | 28 / 34px | 34 / 40px | 550 | −0.015em |
| `h2` | Inter | 20 / 28px | 22 / 30px | 600 | −0.01em |
| `h3` | Inter | 16 / 24px | 16 / 24px | 600 | −0.005em |
| `word-lg` (sibling forms) | Fraunces opsz 36 | 26 / 32px | 30 / 36px | 500 | −0.01em |
| `word` (rows, cards) | Fraunces opsz 24 | 19 / 26px | 20 / 28px | 500 | 0 |
| `body` | Inter | 16 / 24px | 15 / 24px | 400 | 0 |
| `sentence` (examples) | Fraunces opsz 18 | 18 / 28px | 18 / 28px | 400 | 0 |
| `small` | Inter | 14 / 20px | 13 / 20px | 400 | 0 |
| `caption` / overline | Inter | 12 / 16px | 12 / 16px | 600 | +0.06em, uppercase |
| `ipa` | JetBrains Mono | 13 / 20px | 13 / 20px | 450 | 0, colour `--muted`, wrapped in `/…/` |
| `arabic` | Noto Naskh Arabic | 22 / 36px (anchor), 18 / 30px (sentence) | same | 500 / 400 | 0 |
| `kbd` | JetBrains Mono | 11 / 16px | 11 / 16px | 500 | 0 |

Body text on mobile is never under 16px, so inputs don't trigger iOS zoom. Articles (`el`, `l'`, `il`) render in the same font at 60% opacity of the word colour, so the lemma dominates.

### 3.5 Spacing, radii, elevation

- **Spacing (4px base):** `--s-0: 2px; --s-1: 4px; --s-2: 8px; --s-3: 12px; --s-4: 16px; --s-5: 20px; --s-6: 24px; --s-8: 32px; --s-10: 40px; --s-12: 48px; --s-16: 64px; --s-20: 80px`.
- Mobile page gutter: 20px. Desktop content gutter: 32px. Card padding: 16px on mobile, 20px on desktop. Vertical rhythm between sections: 32px on mobile, 40px on desktop.
- **Radii:** `--r-xs: 4px` (kbd, badges) · `--r-sm: 6px` (chips, inputs) · `--r-md: 10px` (buttons, rows) · `--r-lg: 14px` (cards) · `--r-xl: 20px` (sheets, hero) · `--r-full: 999px`.
- **Elevation:** paper design. Prefer borders to shadows.
  - `--e-0`: none, plus 1px `--border`.
  - `--e-1` (cards on hover, popovers): `0 1px 2px rgb(40 30 20 / .06), 0 2px 8px rgb(40 30 20 / .05)`.
  - `--e-2` (sheets, palette, toasts): `0 8px 24px rgb(40 30 20 / .12), 0 2px 6px rgb(40 30 20 / .08)`.
  - Dark mode: shadows at `rgb(0 0 0 / .45)`. Elevated surfaces step up one surface level (`--surface` → `--surface-2`), because shadows barely read on dark backgrounds.
- **Z-index:** base 0 · sticky header 10 · tab bar 20 · sheet 40 · palette 50 · toast 60.

### 3.6 Motion

```css
--dur-1: 120ms;  /* hover, press, toggle */
--dur-2: 200ms;  /* chip/state change, reveal of small content */
--dur-3: 320ms;  /* sheets, card flip, verdict reveal */
--dur-4: 600ms;  /* signature moments only */
--ease-out: cubic-bezier(.2,.8,.2,1);
--ease-in-out: cubic-bezier(.65,0,.35,1);
--ease-spring: cubic-bezier(.34,1.4,.64,1); /* press release, badge pop. Max overshoot is small */
```
What animates:
- Button press: scale .97 at `--dur-1`.
- Route change: content fades in (opacity 0→1, translateY 4px→0, `--dur-2`). No slide transitions between tabs.
- Sheet: translateY 100%→0 at `--dur-3` with `--ease-out`. The backdrop goes to 40% ink.
- Recognize card reveal: a cross-fade plus height expansion (not a 3D flip; 3D flips look like toys).
- Diff letters: the highlight background wipes left→right at 30ms stagger per letter, only on the first render of the Concept hero.
- Progress rings: stroke animates from its last value to the new one over `--dur-4`.
- Audio: a 3-bar equaliser loops while playing (bar heights 40/100/60% keyframes, 900ms).

`prefers-reduced-motion: reduce` sets all durations to 0ms except opacity fades (kept at 120ms). It disables the letter stagger, the equaliser (shows a static "playing" icon instead), ring tweening and the arch loader.
Haptics: on mobile, `navigator.vibrate(8)` on rating, triage verdict and choice selection. Wrap it in a feature check. It never fires for wrong answers.

---

## 4. Layout and navigation

### 4.1 Breakpoints and widths
- `sm` < 640 (mobile, designed at 390), `md` 640–1023 (tablet: mobile layout with a centred 640px column), `lg` ≥ 1024 (sidebar), `xl` ≥ 1440.
- Reading column max width: **720px**. Concept page on desktop: **1080px** (two columns, 7/5 split on a 12-column grid, 24px gap). Grids (Explore): auto-fill, `minmax(220px, 1fr)`, 16px gap.

### 4.2 Mobile shell (390px)
```
┌──────────────────────────────────┐ ← env(safe-area-inset-top)
│ Page header (56px, sticky)       │
├──────────────────────────────────┤
│                                  │
│  content (scroll)                │
│  padding: 20px                   │
│  padding-bottom: 64 + safe + 16  │
│                                  │
├──────────────────────────────────┤
│  ◉      ◎       ▶      ☰     ⋯   │ 64px tab bar + safe-area-inset-bottom
│ Today Explore Study Scenes More  │
└──────────────────────────────────┘
```
- Tab bar: `--surface` at 92% opacity with `backdrop-filter: blur(12px)` and a 1px top border. Icons are 22px Lucide at stroke 1.75; labels are 11px/14px Inter 500. Active tab: icon and label in `--ink`, with a 2px×16px `--accent` bar above the icon. Inactive tabs use `--muted`.
- Tabs: **Today** (`sun`), **Explore** (`library`), **Study** (`layers`, with a due-count badge: a 16px saffron-tint pill with saffron-text number, hidden when 0), **Scenarios** (`messages-square`), **More** (`ellipsis`). More opens a page listing Transfer Lab, Drills, Progress, Settings and Report issue.
- During study sessions, triage and the scenario player, the **tab bar hides** (full-focus mode) and the header shows a close ✕ plus a thin progress bar.

### 4.3 Desktop shell (≥1024)
```
┌────────────┬─────────────────────────────────────────────┐
│ pont⌒      │  Header: breadcrumb · title       ⌘K  ◐  ⚙ │
│            ├─────────────────────────────────────────────┤
│ ⌕ Search ⌘K│                                             │
│            │          content (max 720 / 1080)           │
│ Today    g t│                                             │
│ Explore  g e│                                             │
│ Study  12 g s│                                            │
│ Scenarios g c│                                            │
│ ───────────│                                             │
│ Transfer Lab│                                            │
│ Drills      │                                            │
│ Progress    │                                            │
│ ───────────│                                             │
│ Phase: Spain│                                            │
│ ES CA it   │                                             │
│ Settings   │                                             │
└────────────┴─────────────────────────────────────────────┘
```
- Sidebar: 248px wide, `--paper` background, 1px right border. Collapses to 64px icon-only with `[`. Items are 36px tall with `--r-md` radius. Hover uses `--surface-2`; active uses `--surface-3` with `--ink` text. KeyHints show at the right of items on hover.
- The phase switch at the bottom of the sidebar shows the three target codes in phase order. The third (faded) target is in lowercase at 50% opacity, which mirrors "Phase focus".

### 4.4 Page header pattern
- Mobile: 56px tall. Left: back chevron (only on depth > 1) or the wordmark on Today. Centre-left: title in h3 (it swaps from the in-page h1 when the h1 scrolls out: fade over `--dur-2`). Right: up to 2 icon buttons (40px hit area, 20px icon).
- Every page has an in-content **h1 block**: overline caption (context, e.g. "THEME · FOOD"), h1 in Fraunces, then an optional one-line `--muted` description. 8px gap between each, 24px below the block.
- Desktop: a 56px header with breadcrumb (small, `--muted`, chevron separators), plus right-side ⌘K pill, theme toggle and settings.

---

## 5. Components

Every interactive component has: rest, hover (desktop only), pressed, focus-visible (2px `--focus-ring` outline with 2px offset, never removed), disabled (40% opacity, `cursor: not-allowed`) and loading states.

**Button.** Heights: lg 52px (mobile primary CTA, full width), md 40px, sm 32px. Padding: 20px / 16px / 12px. `--r-md`. Label in Inter 15px weight 600.
- `primary`: `--accent-fill` background, white text (dark theme: `#151311` text). Hover darkens 6% (use `color-mix(in oklab, var(--accent-fill), black 6%)`).
- `secondary`: `--surface` background, 1px `--border-strong`, `--ink` text.
- `ghost`: transparent, `--ink-2` text; `--surface-2` on hover.
- `danger-ghost`: `--danger` text.
- `icon`: square, sized to height, icon 20px.
- Loading: the label stays in place (width preserved) at 0 opacity, with a centred 16px spinner. A trailing KeyHint can be placed inside (desktop only).

**Chip.** 28px tall, 10px horizontal padding, `--r-sm`, 13px Inter 500. Variants: `filter` (toggle: off = `--surface-2`/`--ink-2`; on = `--ink` background, `--paper` text), `info` (tint background + coloured text), `removable` (trailing × 14px).

**LangDot.** 8px circle plus an optional code in caption style. Targets are filled with `--lang-*`. Known languages are a 1.5px ring in `--lang-known`. Sizes: 6px (inline), 8px (default), 10px (hero). Always paired with the code, except inside ConceptRow, where the column position plus `aria-label` carry the language.

**TransferBadge.** 22px tall pill, 8px padding, `--r-full`, 12px Inter 600, icon 12px plus label. Colours from §3.3. `compact` variant: icon-only 22px circle with a tooltip. `score` variant appends `· 82` in tnum `--muted`. Trap badges add a 1px solid `--danger` border so they pop even in greyscale.

**AudioButton.** 40px circle (32px compact, 56px hero). States:
- `idle`: `volume-2` icon in `--ink-2`, `--surface-2` background.
- `loading` (fetching `/audio`, or generating >300ms): 2px `--accent` arc spinning around the ring. The icon stays.
- `playing`: background `--accent-tint`, a 3-bar equaliser in `--accent-text`. Click to stop.
- `fallback-voice`: same as playing, plus a 6px `--saffron` dot at the top-right and a tooltip/aria "Device voice (premium audio not cached)". After the first fallback in a session, show a toast once: "Using your device voice for Catalan."
- `error`: `volume-x` in `--muted`. Tooltip: "Audio unavailable".

Long-press (mobile) or `Shift+click` plays at 0.75×. A 0.75× indicator shows as a 10px "¾" glyph under the button. Keyboard: `Space` plays the focused or primary audio, `Shift+Space` plays slow.

**DiffWord** (letter-level sibling diff). Input: the three target lemmas in phase order. Algorithm: compute alignment against the **first-phase target** (the reference) using Levenshtein with backtrace on accent-stripped lowercase strings. Render rules:
1. Letters shared with the reference: the word colour (`--ink`), no decoration.
2. Substituted or inserted letters in a sibling: background `--lang-{sibling}-tint`, text `--lang-{sibling}`, radius 3px, padding 0 1px.
3. Accent-only differences (é vs e): text in `--lang-*` colour, no background, plus a 1px dotted underline.
4. Deletions (a letter the reference has and the sibling lacks): no marker on the sibling. The reference is never highlighted (it is the anchor).
5. If edit distance / max length > 0.6 (e.g. aceite vs oli), **do not letter-diff**: render the sibling whole in its own colour with a "divergent" chip ("different root"). Letter noise on unrelated words is meaningless.
6. Articles are excluded from the diff.
Example (Spain phase): `universidad` reference · `universi`**`tat`** (ca, the `tat` tinted) · `universi`**`tà`** (it).

**ConceptRow.** Used in lists. 64px on mobile (2 lines), 52px on desktop (1 line).
```
mobile:  🫒  aceite          ●Bridge      ▸
             oli · olio   — oil
desktop: 🫒  el aceite │ l'oli │ l'olio │ oil · huile · زيت │ ●Bridge │ ◔
```
Emoji 20px, then the focus-target word in `word` style, siblings in `small` `--ink-2` with DiffWord tints, gloss in `--muted`. Right side: TransferBadge (compact on mobile), plus a study-state micro-ring (12px: empty = new, half = learning, full = review/mature, olive). Hover: `--surface-2`. Selected (keyboard): `--surface-3` plus a 2px `--accent` left bar. On desktop the row is a link and Enter opens it.

**ConceptHero (tri-form).** See the Concept page (§6.5).

**BridgeLine.** One line explaining the transfer. Anatomy: `[arch icon 12px] via [LangDot fr] université · rule -té → -dad`. "via" is caption-style `--muted`; the anchor word is Fraunces 15px `--ink`; the rule is a link chip in JetBrains Mono 12px with `--sea-text` on `--sea-tint` that opens the Rule page. Arabic anchors render RTL inline with `<bdi>`. Variants: `inline` (one line, truncates with ellipsis) and `stacked` (the hero version, below).

**EtymologyCard.** `--surface` card with `--r-lg` and a 1px border. A caption header "ORIGIN", then a horizontal lineage: `Latin oleum → ca oli · it olio · fr huile`.
**Al-Andalus treatment** (when `sourceLang = "ar"`): the card gets a `--saffron-tint` background, a 2px left border in `--saffron`, the header "AL-ANDALUS · ARABIC LOAN" and a 16px eight-point-star glyph (SVG, `--saffron-text`). The Arabic `formNative` sits at the right in Noto Naskh 28px with the transliteration below it in italic Inter 13px, an arrow `→`, then the target word in Fraunces 26px. Below that, a **sibling ledger**: three rows (es/ca/it), each "kept the Arabic ✓" in olive or "kept Latin ✕ (oli)" in muted. Last, the note. Low-confidence etymologies are never rendered.

**ExampleCard.** Focus view: the sentence in the focus target, `sentence` style, with the highlighted span in `--lang-*` colour at weight 600 and a 2px underline at 40% alpha. Then the EN translation in `small` `--muted`. Then an AudioButton (compact) and a register chip ("informal"). An "All six ▾" disclosure expands (height animation, `--dur-3`) to six rows, each LangDot + code + sentence, in order: phase targets first, then known languages in `knownOrder`. Arabic rows are right-aligned, `dir=rtl`, Noto Naskh 18px. Each target row has a compact AudioButton.

**FalseFriendCallout.** Full width, `--danger-tint` background, 1px `--danger` border at 30% alpha, `--r-lg`, 16px padding. Header: `triangle-alert` 16px plus "False friend" (caption, `--danger`). Body: "**embarazada** ≠ embarrassed" (Fraunces 20px, with ≠ in `--danger`); "means *pregnant* · say **avergonzado/a** instead". Then the trap sentence struck through 1px (`--muted`) above the correct sentence. Severity 3 adds "High embarrassment risk" as a chip.

**ProgressRing.** Sizes 16 / 40 / 120px. Track: `--surface-3`. Stroke: the language colour, or `--olive` for "free". Stroke width = size/10, round caps. The centre number is Fraunces tnum. Animation per §3.6. `role="img"` with `aria-label="61% of Spanish readable"`.

**StatTile.** `--surface` card, 16px padding. Caption label on top, value in `display-num` at a smaller 32px (Fraunces), delta or subline in `small` `--muted`. No sparkline unless data exists.

**Heatmap.** 120 days = 18 columns × 7 rows, 11px cells with a 3px gap and 2px radius. Five-step scale from `--surface-2` to `--olive` (light: `#EEF1E4, #CFD9AE, #A9BC74, #7F9447, #56682D`; dark: `#2A3020, #3D4A28, #5B6E35, #7F9A4A, #A3B86A`). Tooltip: "Tue 3 Nov · 42 reviews". Today's cell gets a 1px `--ink` outline.

**EmptyState.** Centred, max width 320px. A 48px line illustration (arch-based, stroke 1.5px `--border-strong`), an h3 headline, a `small` `--muted` line and at most one secondary button. Copy from §2.

**Skeleton.** `--surface-2` blocks with exact final geometry and the same radii. Shimmer: a linear-gradient sweep, 1.4s infinite (off under reduced motion). Show only after 150ms (prevents flashes).

**CommandPalette (⌘K / Ctrl K, or `/`).** Centred modal, 640px wide, top 15vh, `--e-2`, `--r-xl`. On mobile it is a full-screen sheet opened from the header search icon. Input: 52px tall, 18px text, placeholder "Search 6 languages, or type a command…". Results are grouped: Words (ConceptRow compact, with the matched form and its LangDot, so "huile" shows a FR dot and lands on food.oil), Themes, Scenarios, Rules, Commands ("Start review", "Switch to Italy phase", "Toggle dark mode", "Triage Free Words"). ↑/↓ move, Enter opens, ⌘Enter opens in the background, Esc closes. Debounce 120ms. Arabic input is right-aligned automatically when the first strong character is RTL (`dir="auto"`).

**ShortcutSheet (`?`).** Dialog with a two-column table of KeyHint and description, grouped Global / Lists / Concept / Study / Scenario.

**Toast.** Bottom centre (mobile: above the tab bar, 16px gap), 44px minimum height, `--ink` background with `--paper` text (inverted in both themes), `--r-md`, max width 420px. Auto-dismisses after 4s, pauses on hover, and can include one action. At most 1 visible at a time; new toasts replace the old one. Uses `aria-live="polite"`.

**Sheet / Dialog.** Mobile: a bottom sheet with `--r-xl` top corners, a 4px×36px grabber, drag-to-dismiss (threshold 30% height or velocity > 0.5px/ms) and a max height of 92vh. Desktop: a centred dialog, 520px wide (or a right side-panel of 440px for detail). Focus trap, Esc to close, and focus returns to the trigger.

**Segmented control.** 36px tall, `--surface-2` track, 2px inset, selected segment `--surface` with `--e-1`, 13px Inter 600. The indicator slides at `--dur-2`. Used for the language picker (ES | CA | IT), speed and register.

**KeyHint.** `kbd`-style: 20px minimum width and height, padding 0 5px, `--r-xs`, 1px `--border-strong` with a 1px bottom border, `--surface` background, `--muted` text. Hidden below `lg` and on touch devices (`@media (hover: none)`).

---

## 6. Screens

Keyboard conventions everywhere on desktop: `j/k` or `↑/↓` move selection in lists, `Enter` opens, `Esc` goes back or closes, `g` then a letter navigates (`g t` Today, `g e` Explore, `g s` Study, `g c` Scenarios, `g l` Lab, `g p` Progress), `⌘K` palette, `?` shortcuts, `1/2/3` switch the focus target where a language picker exists, `Shift+D` toggles theme.

### 6.1 Today
Purpose: a 3-second answer to "what should I do now?". Source: `GET /srs/stats`, `/progress`, `/triage/next?limit=1` (for `remaining`), `/meta`.

```
MOBILE                                 DESKTOP (720 column)
┌────────────────────────────────┐     ┌──────────────────────────────────────────┐
│ pont⌒                    ⌕  ◐ │     │ SUNDAY 6 DECEMBER · SPAIN PHASE           │
│                                │     │ Buenos días.                              │
│ SUNDAY 6 DEC · SPAIN PHASE     │     │ ┌────────────────────┐ ┌───────────────┐ │
│ Buenas tardes.                 │     │ │ 61%                │ │ 24 due  ·  8 new│ │
│                                │     │ │ of Spanish you can │ │ ~6 min        │ │
│ ┌────────────────────────────┐ │     │ │ already read  ◯ES  │ │ [Start  ⏎]    │ │
│ │ 24 due · 8 new    ~6 min   │ │     │ └────────────────────┘ └───────────────┘ │
│ │ ▂▃▅▂▁ next 7 days          │ │     │ ┌ Free Words: 38 waiting ─────── [T] ┐   │
│ │ [ Start review          ⏎ ]│ │     │ └──────────────────────────────────────┘ │
│ └────────────────────────────┘ │     │ CONTINUE                                  │
│ ┌──────────────┐┌────────────┐ │     │  ☕ Your first café con leche · 3/6       │
│ │ ◔ 61%        ││ 38          │ │     │  🧭 Pack: First 72 hours · 41/60         │
│ │ ES readable  ││ Free Words │ │     │ ONE MINUTE OF TRANSFER                    │
│ └──────────────┘└────────────┘ │     │  Rule of the day: -té → -dad   (12 words) │
│ CONTINUE                       │     │  université → universidad   [Decode 5 →]  │
│ ☕ Café con leche  · 3/6     ▸ │     └──────────────────────────────────────────┘
│ 🧳 First 72 hours · 41/60   ▸ │
│ RULE OF THE DAY                │
│ -té → -dad        12 words  ▸ │
└────────────────────────────────┘
```
- The greeting switches by time of day in the focus language (Buenos días before 13:00, Buenas tardes until 20:30, Buenas noches after; ca: Bon dia / Bona tarda / Bona nit; it: Buongiorno / Buon pomeriggio / Buonasera). Fraunces h1.
- Review card: primary CTA, full width, 52px. The minutes estimate is cards × 15s, rounded. The forecast mini-bars are 7 bars, 24px tall, `--surface-3`, with today in `--accent`.
- Readable tile: a 40px ProgressRing in `--olive` with `freeWordsPct` for the focus target. Tap opens Progress.
- Rule of the day: deterministic, hash(date) over the rules list.
- Empty (0 due, 0 new): the review card turns into an EmptyState line (§2), and "Triage Free Words" becomes the primary button.
- First run (nothing studied, nothing triaged): show only the **Signature moment A** card (§7) with "Start with Free Words" as primary and "Browse the 72-hour pack" as secondary.
- Keys: `Enter` start review, `t` triage, `r` rule of the day.

### 6.2 Explore (themes grid)
Header h1 "Explore", subline "1,512 words · 20 themes". Top row: horizontal scroll of **Packs** (cards 240×120px on desktop, 200×112px on mobile: emoji 24px, title h3, "60 words · Barcelona" `--muted`, and a 3px progress bar at the bottom in the context language colour). Then a "Themes" caption, then the grid.

```
┌───────────────┐ Theme card: --surface, --r-lg, 16px padding, min-height 132px
│ 🍽            │ emoji 24px · title (Fraunces 20px) · "Lo esencial" in the focus lang (small, lang colour)
│ Food          │ meta: "94 words · 6 sections"
│ La comida     │ bottom: three 3px bars (es/ca/it studied+known %), stacked rows 4px apart
│ 94 · 6 sect.  │
│ ▬▬▬▬───  ES   │
└───────────────┘
```
Mobile: a 2-column grid (gap 12px). Desktop: auto-fill. Keyboard: arrow keys move in 2D and Enter opens. Loading: 8 skeleton cards.

### 6.3 Theme page
Header: overline "THEME", h1 (EN title), then the title in all three targets on one line, each in its lang colour, small, separated by " · ". Below that, a sticky filter bar (48px, `--paper` at 92% with blur): subtheme chips (scrollable) plus a label filter (Free / Bridge / New / Trap chips) plus the language Segmented control on desktop.
Body: sections per subtheme, each with an h2 and count, then ConceptRows. Section header action: "Triage these" (ghost) when untriaged items exist.
Desktop adds a right rail (280px, sticky): per-language ProgressRings (40px) and the label distribution as a 100% stacked bar (free olive / bridge sea / new surface-3 / trap danger) with counts.
Keys: `f` focus filter, `1/2/3` switch language, `j/k`, `Enter`, `x` select a row (bulk "Add to study").
Empty filter: "No traps in Food. Rare, enjoy it."

### 6.4 Pack page
Same as Theme, without subtheme sections. Header adds context chip ("Madrid" / "Barcelona" / "Italy") and two CTAs: primary "Study this pack" (POST `/srs/cards` for all, then start a session filtered to them) and secondary "Triage first". Each row shows an AudioButton (pack audio is pre-generated) at the left of the gloss. A sticky bottom bar on mobile carries the primary CTA.

### 6.5 Concept page (the hero)

The page has to make the user think "of course: I already knew this". It reads top to bottom as **word → siblings → bridge → warnings → origin → usage**.

```
MOBILE 390
┌──────────────────────────────────┐
│ ‹ Food · Staples        ⌕   ⋯   │
│                                  │
│ 🫒  NOUN · A1 · m      ●Bridge 85│  caption row + TransferBadge (score variant)
│                                  │
│  el aceite              (◉)      │  display-word 48px, article 60%; hero AudioButton 56px
│  /aˈθejte/  · pl. aceites        │  ipa + plural
│                                  │
│ ┌──────────────────────────────┐ │  SIBLING STRIP (--surface, r-lg)
│ │ ● CA  l'oli          ◉  /ˈɔli/│ │  word-lg, lang colour on the dot only, word in ink
│ │ ● IT  l'olio         ◉       │ │  DiffWord between ca/it (they're close); es↔ca divergent
│ │ ↳ different root from ES     │ │  divergent chip, sea
│ └──────────────────────────────┘ │
│                                  │
│ YOU ALREADY KNOW                 │  caption
│ ┌──────────────────────────────┐ │  BRIDGE PANEL (stacked BridgeLine)
│ │ ○AR  الزَّيْت  az-zayt  ⌒ aceite│ │  the strongest bridge first, emphasised
│ │      Arabic loan · free for you│ │
│ │ ○FR  l'huile   ⌒ oli · olio   │ │
│ │ ○EN  oil                      │ │
│ └──────────────────────────────┘ │
│                                  │
│ ┌ AL-ANDALUS · ARABIC LOAN ✦ ──┐ │  EtymologyCard (saffron)
│ │ الزيت  →  aceite              │ │
│ │ az-zayt                       │ │
│ │ ES kept the Arabic   ✓        │ │
│ │ CA, IT kept Latin oleum ✕     │ │
│ └──────────────────────────────┘ │
│                                  │
│ IN USE                           │
│ ¿Me pasas el **aceite**?   ◉  inf│  ExampleCard ×2–3
│ Can you pass me the oil?         │
│ All six ▾                        │
│                                  │
│ NOTE                             │
│ In Spain 'aceite' almost always… │
│                                  │
│ ‹ prev: pan        next: sal ›   │
├──────────────────────────────────┤
│ [ Learn this ]   [ I know it ]   │  sticky action bar (if not studied/triaged)
└──────────────────────────────────┘
```

```
DESKTOP 1080 (7/5 columns)
┌───────────────────────────────────────────────┬──────────────────────────────┐
│ Food › Staples                         ← → ⌘K │                              │
│ 🫒 NOUN · A1 · m                    ●Bridge 85 │ YOU ALREADY KNOW             │
│                                               │ ○AR  الزَّيْت  az-zayt ⌒ aceite│
│   el aceite    (◉)                            │ ○FR  l'huile ⌒ oli · olio    │
│   /aˈθejte/ · pl. aceites                     │ ○EN  oil                     │
│                                               │                              │
│ ┌───────────────┬──────────────┬────────────┐ │ ┌ AL-ANDALUS ✦ ────────────┐ │
│ │ ● ES          │ ● CA         │ ● IT       │ │ │ الزيت → aceite           │ │
│ │ el aceite  ◉  │ l'oli     ◉  │ l'olio  ◉  │ │ │ ES ✓   CA ✕   IT ✕       │ │
│ │ /aˈθejte/     │ /ˈɔli/       │ /ˈɔːljo/   │ │ └──────────────────────────┘ │
│ │ ●Bridge 85    │ ●Free 80     │ ●Free 78   │ │                              │
│ └───────────────┴──────────────┴────────────┘ │ RULES THAT EXPLAIN THIS      │
│  ↳ ES took Arabic; CA & IT kept Latin oleum   │  (none) / rule chips         │
│                                               │                              │
│ IN USE                                        │ NOTE                         │
│ ¿Me pasas el aceite?  ◉ informal              │ In Spain 'aceite' almost…    │
│ Can you pass me the oil?                      │                              │
│ ▾ All six languages                           │ [L] Learn  [K] Know  [F] Flag│
└───────────────────────────────────────────────┴──────────────────────────────┘
```

Rules:
- **Hero word:** the focus target (or the first phase target) in `display-word`. The article sits at 60% opacity. The word in `--ink`, not the lang colour: colour lives on the dot and badge. Gender as a caption ("m", "f") in the overline. On mobile the other two targets go in the **Sibling strip**. On desktop, a **tri-column** strip shows all three equally (the hero above repeats the focus form large). Tri-column cells: `--surface`, 16px padding, 1px dividers. The focus column has a 2px top border in its lang colour. The faded-phase target (third) renders at 70% opacity until hovered.
- **DiffWord** applies inside the strip (rules in §5). If any pair is divergent, show one sea-coloured line under the strip, taken from the `divergent` link note (e.g. "Spanish took the Arabic word, Catalan kept the Latin one."), prefixed with the `git-fork` icon.
- **Bridge panel ("You already know"):** rows for each known language in `knownOrder`, but the row matching `transfer[focus].via` moves to the top with emphasis: `--sea-tint` background, the arch glyph in `--sea`, and a sub-caption from the strongest link note ("Your Arabic gives you this one for free"). Each row: LangDot (hollow) + code, anchor word (Fraunces 18px; Arabic in Naskh 22px with `vocalized` when `showArabicVocalized`), an arch glyph `⌒`, and the target forms it bridges to. Rule matches render as BridgeLine rule chips (`-té → -dad`) under the relevant row. Tapping a rule chip opens the Rule page.
- **False friends:** if `falseFriends.length`, a FalseFriendCallout sits **directly under the hero, above the Sibling strip**. It is the only element allowed above the siblings. The TransferBadge reads "Trap".
- **Examples:** up to 3 ExampleCards. Their order follows `registerDefault`, so formal first when set.
- **Sticky action bar** (mobile) / right-column buttons (desktop): "Learn this" (primary → POST `/triage` learn) and "I know it" (secondary → known). Once studied, they are replaced by the study state: "In review · due in 4 days" (`small` `--muted`) plus "Study now".
- **Overflow menu ⋯:** Report issue (Sheet with textarea → `/flags`), Copy link, Show IPA toggle.
- **Keys:** `Space` play hero, `1/2/3` play es/ca/it, `←/→` prev/next sibling concept, `e` expand all examples, `l` learn, `k` know, `f` flag, `Esc` back.
- **Loading:** skeleton of the hero (48px bar at 60% width), the strip (3 cells) and 2 example blocks.
- **404:** EmptyState with the copy from §2.

### 6.6 Study session

Full focus: no tab bar or sidebar. The header has ✕ (Esc, with a confirmation only if more than 3 cards remain: "Leave? Progress so far is saved."), a 3px progress bar (`--accent` on `--surface-3`) and a counter "12 / 32" in tnum `--muted`. The card is centred in a max width of 560px. The rating bar is pinned to the bottom on mobile.

**Recognize** (target → meaning):
```
┌──────────────────────────────┐
│ ✕  ━━━━━━━━━──────   12/32   │
│                              │
│        ● ES · noun           │
│                              │
│        el aceite             │  display-word
│          (◉)                 │  autoplay if cached
│                              │
│                              │
│  [ Show  ␣ ]                 │  full width, secondary
└──────────────────────────────┘
after reveal (cross-fade + height, 320ms):
│        el aceite   (◉)       │
│        ─────────             │
│        oil                   │  h2, ink
│  ○AR الزيت ⌒ · ○FR huile     │  BridgeLine inline (the hero bridge)
│  ¿Me pasas el aceite?        │  one example, small
├──────────────────────────────┤
│ [Again 1][Hard 2][Good 3][Easy 4] │ rating bar
```
**Rating bar:** 4 equal buttons, 56px tall on mobile, gap 8px. Each shows the label (Inter 15px 600) and the next interval below it ("<1m", "6m", "2d", "8d", 12px `--muted`, computed client-side estimate or omitted if unknown). Colours: Again `--danger` text on `--surface`, Hard `--warn` text, Good `--olive-text` on `--olive-tint` (it is the default, so it gets a filled look), Easy `--sea-text`. Keys `1–4`, and `Space` = Good after reveal. Suggested rating (from `/srs/check`) gets a 2px ring.

**Produce (typed):** a prompt of the anchors (EN gloss as h2; FR and AR anchor rows beneath, each with a LangDot) plus a target chip "→ ES". The input is 56px tall, Fraunces 24px, centred, `autocapitalize=off autocorrect=off spellcheck=false lang="es"`. Under it, an accent helper row on mobile: chips `á é í ó ú ñ ü ¿ ¡` (ES), `à è é í ï ò ó ú ü ç l·l` (CA), `à è é ì ò ù` (IT). Enter submits. **Verdict panel** (slides up from below the input, `--dur-3`):

| verdict | panel | headline |
|---|---|---|
| exact | olive tint, `check` icon | "Exacto." plus the form with its article |
| accent | olive tint, with the accented letter highlighted saffron | "Right, mind the accent: avi**ó**n" |
| close | saffron tint | "Close. aceite (you typed acite)" plus a letter diff: missing letters shown as saffron underlines |
| wrong | neutral `--surface-2` (not red) | "It's **aceite**." plus the bridge line |
| **sibling** | see below | |

**Sibling interference moment** (verdict `sibling`). This is a teaching moment, not an error. The panel uses `--surface` with a 2px left border in the **sibling's** lang colour:
```
┌──────────────────────────────────────┐
│ ⇄  SIBLING INTERFERENCE              │  caption, in the sibling's colour
│ That's the Italian. Right idea,      │
│ wrong sibling.                       │
│                                      │
│  you typed   ● IT  olio              │  word, struck through? NO: shown intact, it's a real word
│  Spanish     ● ES  aceite   (◉)      │  word-lg, ink
│                                      │
│  ES took Arabic az-zayt; IT kept     │  divergent link note
│  Latin oleum.                        │
│  + Contrast card added: aceite ↔ olio│  olive small with check icon
└──────────────────────────────────────┘
```
The typed word is never struck through: it is a correct Italian word and we say so. The two rows animate in sequence (the second 120ms after the first). Rating defaults to Again (1). The review is posted with `interferenceLang`. Desktop keys: `Enter` accepts the suggested rating and continues; `1–4` override.

**Listen:** a large 96px AudioButton in the centre that autoplays (cached or the device voice). `r` replays and `s` plays slow. "Show" reveals the word, IPA, meaning and bridge, then the rating bar.

**Session summary:**
```
┌──────────────────────────────┐
│ Hecho.                       │  h1 Fraunces
│ 24 cards in 6 min            │
│                              │
│ ┌────────┐┌────────┐┌───────┐│  StatTiles: Retention 88% · New 8 · Interference 2
│ └────────┘└────────┘└───────┘│
│ MIX-UPS                      │
│ ● ES aceite  ⇄  ● IT olio  ×2│
│ STRUGGLED                    │  words rated Again, as ConceptRows
│ BRIDGES YOU USED             │  top 3 rules/anchors hit this session (chips)
│ [ Done ]   [ 10 more ]       │
└──────────────────────────────┘
```
Empty queue on entry: EmptyState "Nothing due. Go outside and use it." plus "Triage Free Words".

### 6.7 Triage: "Free Words"
Purpose: clear easy words fast. Source: `/triage/next`. Full focus mode.
```
┌──────────────────────────────┐
│ ✕  Free Words · ES     38 left│
│                              │
│  ┌────────────────────────┐  │  card, --surface, r-xl, e-1, 340px tall
│  │ 🏛  ●Free 92            │  │
│  │                        │  │
│  │   la universidad       │  │  display-word (40px here)
│  │                        │  │
│  │   (tap or ␣ to check)  │  │  muted
│  └────────────────────────┘  │
│                              │
│ [← Surprised me] [Obvious →] │  56px, secondary / primary
└──────────────────────────────┘
```
- Flow: the word shows **first, without its meaning** (the test is "can you read it?"). Space or tap triggers **the reveal**: the bridge slides in under the word (`--dur-3`): "○FR université ⌒ rule -té → -dad", the EN gloss, and audio autoplays if cached. The user then decides.
- Swipe right = Obvious (known), swipe left = Surprised me (learn). The card follows the finger with rotate(±6deg max). Past 96px, the edge shows a stamp label ("Obvious" in olive on the left / "Learn" in accent on the right, opacity tied to drag distance). On release past the threshold, it flies out over 200ms. Otherwise it springs back.
- Keys: `→` or `k` = Obvious, `←` or `j` = Learn, `Space` reveal, `u` undo the last one (a toast with Undo for 4s also appears after each verdict).
- The decision is allowed before the reveal (power users).
- Every 10 items, a tiny interstitial line above the card for 1.2s: "10 more Spanish words you already had." End: Signature moment A recap plus "Inbox zero" copy.

### 6.8 Scenarios

**List:** grouped by context (Madrid · Barcelona · Italy; the current phase's group first). Card rows: emoji 28px, title (h3), npc role (`small` `--muted`), chips (CEFR, language dots) and last-run score (ProgressRing 16px plus the number), or "New". The filter is a Segmented control (All / Spain / Barcelona / Italy).

**Briefing** (before the player): emoji, h1 title, setting text (`sentence` style, italic), Goal (h3 + body), culture note (a saffron-tint card), key phrases (each with an AudioButton and EN), then the primary CTA "Start" (and "Study key phrases first", secondary).

**Player** (chat-like stage, full focus):
```
┌──────────────────────────────┐
│ ✕  Café con leche   ●●●○○○   │  node dots progress
│                              │
│ ☕ Waiter                     │  NPC name caption
│ ┌──────────────────────────┐ │  NPC bubble: --surface, r-lg (top-left 4px), max 85%
│ │ ¡Buenos días! ¿Qué te    │ │  Fraunces 19px
│ │ pongo?              (◉)  │ │  autoplay audio
│ │ ┈ Good morning! What can…│ │  EN hidden by default; tap "EN" toggle reveals (small muted)
│ └──────────────────────────┘ │
│                              │
│        You ▸ ┌─────────────┐ │  past user lines: right-aligned, --accent-tint bubble
│              │ ...         │ │
│              └─────────────┘ │
│ ─────────────────────────────│
│ CHOOSE                       │  choice tray (bottom-anchored, scroll if long)
│ ┌──────────────────────────┐ │  choice card: --surface, 1px border, r-md, 14px padding
│ │1 ¿Me pones un café con   │ │  sentence 17px; EN under it only if "Show translations" is on
│ │  leche, por favor?       │ │
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │2 Quiero un café.         │ │
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │3 Estoy embarazada de café│ │
│ └──────────────────────────┘ │
└──────────────────────────────┘
```
- Choices are shuffled per run. Keys `1–n` select, `e` toggles EN, `Space` replays NPC audio.
- **Feedback reveal after choice** (`--dur-3`): the chosen card stays and the others fade to 0 and collapse. The chosen card gets a quality treatment: best = olive left border plus "Natural." chip; ok = saffron left border plus "Works." chip; wrong = **neutral** border plus a "Hmm." chip (no red). `feedback_en` appears beneath it in `small` `--ink-2`. If the feedback mentions a false friend, it renders as a compact FalseFriendCallout. Then a "Continue ⏎" button (auto-advance is off: the user reads at their own pace). The choice then becomes a user bubble in the transcript.
- **Repair turns:** after a wrong choice, the next NPC node gets a 12px "repair" chip with the `rotate-ccw` icon and the header line "Hmm. Let's see how they react." The NPC bubble gets a dashed 1px border to signal a repair branch. Choosing best in a repair shows "Repaired." in olive.
- Narrator nodes: centred, italic Inter 14px `--muted`, no bubble, with thin rules on both sides.
- **Ending screen:** outcome headline (success: "Done. You got your café con leche." / partial: "You got there, with a detour." / fail: "That one got away. Try a different line?"). A score as a 120px ProgressRing (olive ≥80, saffron 50–79, muted <50, never red). The path recap as a row of dots coloured by quality, each tappable to see the line. **Key phrases** list with AudioButtons and a "Add all to study" button. Culture note. CTAs: "Replay" (secondary), "Next scenario" (primary).

### 6.9 Drills hub and drills
**Hub:** h1 "Drills", then 4 cards in a list (mobile) or 2×2 grid (desktop). Each card: icon, title, one-line pitch, the language Segmented control and "10 items · ~3 min".
- Decoder: "Read words you've never seen."
- Minefield: "Spot the false friend before it spots you."
- Spot the language: "ES, CA or IT? By ear."
- Contrast: "Your mix-ups, untangled." (disabled until interference exists).

All drills share a shell: full focus, progress bar, an item card, an answer area and a feedback panel. The end screen shows score, missed items and "Again".

**Decoder:** the card shows the rule title chip (`-té → -dad`), the source word with LangDot (○FR **université**, Fraunces 32px), the gloss, and the prompt "In Spanish?". 4 option buttons (2×2 on mobile, 52px tall, Fraunces 20px). Keys 1–4. Feedback: the correct option goes olive. A wrong pick goes neutral with a struck-through 1px line (it is not a real word, so striking is fine here). The `explanationMd` renders below with the rule applied visually: `universi|té → universi|dad`, with the changed segment in sea.

**Minefield:** a sentence in Fraunces 22px with the false-friend word underlined dotted. The question "Is this right?" with two big buttons, ✓ Correct (`y`) and ✕ Trap (`n`). Feedback: a FalseFriendCallout plus the corrected sentence.

**Spot the language:** a 96px AudioButton autoplays. Three big language buttons (ES / CA / IT, LangDot + code + name, 64px tall). Keys 1/2/3. After the answer: the text appears, with the `tell` as a sea-tint line ("`·l` and `ny` → Catalan") and the giveaway letters highlighted in the language colour.

### 6.10 Transfer Lab
Hub with 4 sections (cards on mobile; a tabs row on desktop): Sound rules · False friends · Al-Andalus · Divergences.

- **Rules index:** a list grouped by `category`. Row: the rule in mono (`fr -té → es -dad`), title, reliability as a 5-dot meter (olive), coverage "explains 34 words". Search filter at the top.
- **Rule page:** h1 in mono display (Fraunces would mangle the hyphens; use JetBrains Mono 28px), from→to LangDots, the explanation (markdown, body), an **examples table** (source | → | target | gloss; exceptions in a separate "Exceptions" sub-table with a saffron chip), then "Words this rule unlocks" as ConceptRows. CTA: "Decode 10 with this rule".
- **False friends gallery:** a card grid (1 column on mobile, 3 on desktop). Each card is a FalseFriendCallout-mini: word plus lang, "≠ looks-like (lang)", real meaning and a severity chip. Filters: language and severity. Tap expands into a Sheet with both sentences plus audio.
- **Al-Andalus layer:** a header with the eight-point star motif as a subtle 6% opacity repeating background on `--saffron-tint`. Intro: "Your Arabic, hiding in plain Spanish." A list of loans: Arabic `formNative` (Naskh 24px, right) ↔ target word (Fraunces 22px, left), plus the sibling ledger as three LangDots, filled = kept Arabic, hollow = Latin (e.g. azúcar ES● CA● IT● zucchero). Sort: "kept by all three" first. Counter in the header: "34 words you half-know through Arabic."
- **Divergences:** rows where the siblings split. Three forms in columns with a `git-fork` icon and the note. Filter by theme.

### 6.11 Progress
```
┌──────────────────────────────────┐
│ Progress            ES CA IT seg │
│ ┌──────────────────────────────┐ │
│ │      ◯ 61%                   │ │  120px ring, olive
│ │ of Spanish you can already   │ │
│ │ read. 412 known · 230 learning│ │
│ └──────────────────────────────┘ │
│ [StatTile streak][retention][due]│  3 tiles (2+1 on mobile)
│ ACTIVITY  heatmap 18×7           │
│ NEXT 14 DAYS  forecast bars      │
│ SIBLING MIX-UPS                  │
│  aceite ⇄ olio (IT)        ×3  ▸ │  interference list: expected → given with lang colours
│  salir ⇄ sortir (CA)       ×2  ▸ │
│ BY THEME                         │
│  🍽 Food  ▬▬▬▬▬──  es 62 ca 20 it 4│  three thin bars per theme
└──────────────────────────────────┘
```
Desktop adds an **interference matrix**: a 3×3 grid (expected row × given column, diagonal empty). The cell count is shown in tnum with the background at alpha proportional to the count in the given lang tint. Click filters the list. Streak shows as a plain number with no flame icon.

### 6.12 Settings
Grouped list (iOS-like rows, 52px, `--surface` card groups with `--r-lg`):
- **Phase focus:** a large Segmented control "Spain · Italy", with the live order preview "ES · CA · it" beneath. The change animates the sidebar/phase chips.
- Focus language, visible targets (3 toggles; at least one required), known order (draggable list FR/EN/AR with grips; keyboard: Alt+↑/↓).
- Register default (Formal / Informal), daily new limit (stepper 5–50, step 5), theme (System/Light/Dark).
- Audio: autoplay, premium audio for sentences, **TTS budget meter**: a 6px bar (`--sea` fill on `--surface-3`; turns `--warn` at ≥80% and `--danger` at 100%) with "8,420 / 15,000 characters this month · resets 1 Jan". Copy beneath: "Autoplay only uses cached audio. It never spends budget."
- Display: show IPA, show Arabic vowels (with a live preview: زَيْت vs زيت).
- About: content counts, version, Report issue.
Changes save on change (PUT, optimistic) and show a toast "Saved" only on error recovery. Silent success.

---

## 7. Signature moments

**A. "You can already read 61% of Spanish."** Trigger: first run (Today) and the end of the first triage batch. Card: full width, `--surface`, r-xl, 32px padding. Sequence: (1) the caption "BEFORE YOUR FIRST LESSON" fades in; (2) the 120px olive ring and the Fraunces `display-num` count up from 0 to `freeWordsPct` over 1200ms with `--ease-out` (tnum, so no jitter); (3) at 1200ms, the line "of everyday Spanish is already readable to you, thanks to French, English and Arabic." fades in; (4) at 1500ms, three stacked micro-bars show the contribution by language (FR, EN, AR: counts of concepts whose `via` is that language), each with its hollow LangDot, growing left to right with a 80ms stagger. CTA: "Prove it: triage 30 words". Reduced motion: final state instantly. It shows once per target (store a flag in localStorage `pont.sigA.<lang>`), and the same ring appears afterwards in Progress.

**B. The Arabic loan reveal.** On a Concept page whose etymology has `sourceLang: ar`, the first time per concept, the Bridge panel's AR row renders first. The Arabic word `الزيت` appears in Naskh 28px, then the article `ال` **morphs**: an inline highlight on `al-`/`az-` in the transliteration, and a 1px saffron connector line draws (stroke-dashoffset, 600ms) from the transliteration's `az-` to the `a-` of `aceite` in the hero. Copy under it: "The *a-* in aceite is the Arabic article al-." Shown in reviews too: on reveal of a loan in Recognize, the AR row is promoted and given the saffron left border. Reduced motion: no line, the highlight only.

**C. The interference catch.** As specified in §6.6. Plus: the first time ever, a one-time Sheet explains it: "Pont noticed you typed a real Catalan word. We call that sibling interference. It means your Romance core is working, just routing to the wrong exit. We'll drill the pair." There is a counter in Progress. The 2px sibling-coloured border and "⇄" glyph form the consistent visual language for interference everywhere (summary, progress, contrast cards).

**D. The decoder click.** In Decoder, after 3 correct answers in a row on the same rule, the rule chip expands inline for 1.6s into "−té → −dad · you've cracked it · 34 more words unlocked", with the count rolling up in tnum. Clicking it goes to the Rule page. No sound.

**E. Phase switch.** Switching Spain → Italy in Settings or ⌘K: every visible tri-form strip reorders with a FLIP animation (320ms, `--ease-in-out`). The previously faded IT column brightens to full opacity while CA fades to 70%. Toast: "Benvenuto in Italia. Italian leads now." Reduced motion: an instant reorder.

---

## 8. Accessibility rules

1. Contrast: body and UI text ≥ 4.5:1, large text (≥24px, or ≥19px bold) and icons ≥ 3:1. `--faint` is only for placeholders and disabled states. All pairs in §3 are pre-checked. Any new pair must be checked.
2. Every text node carries its language: `lang="es|ca|it|fr|en|ar"` on word and sentence elements (screen readers switch voice; also needed for hyphenation and the Arabic font). Arabic gets `dir="rtl"`. In mixed lines, wrap it in `<bdi>`.
3. Colour is never the only signal: languages carry codes, transfer labels carry icons and text, verdicts carry headlines, and trap badges carry borders.
4. Hit targets: ≥44×44px on touch (visual size can be smaller with padding to compensate). Interactive gap ≥ 8px.
5. Focus: visible `:focus-visible` ring everywhere (2px `--focus-ring`, 2px offset). Logical tab order. Skip-link "Skip to content". Sheets and dialogs trap focus and restore it on close.
6. Keyboard: everything reachable without a mouse. Single-key shortcuts are disabled while an input is focused, and can be turned off in Settings (WCAG 2.1.4).
7. Audio: never the sole carrier of required info. In Listen and Spot, the text becomes available after answering. Autoplay respects `autoplayAudio` and never autoplays on page load outside Study, Triage or Scenario.
8. Screen reader labels: AudioButton `aria-label="Play aceite, Spanish"` and `aria-pressed` while playing. DiffWord exposes the plain word (the highlights are `aria-hidden` spans, with an sr-only "differs from Spanish at: t-a-t"). ProgressRing `role="img"` with a label. Verdict panels `role="status"`.
9. Motion: honour `prefers-reduced-motion` per §3.6. Nothing flashes more than 3 times a second.
10. Text zoom: layouts survive 200% zoom and 320px width without horizontal scroll. Use rem units for type (root 16px).

---

## 9. Engineer QA checklist (visual polish)

Run on 390×844 and 1440×900, in both light and dark, before every milestone screenshot.

- [ ] No hard-coded colours, sizes or durations outside `tokens.css`. Grep for `#` hex in components = 0.
- [ ] Fraunces is used only for words, sentences, h1 and display numbers. Inter for everything else. No faux bold/italic (all weights loaded).
- [ ] Every target word has `lang`. Every Arabic string has `dir="rtl"` and Naskh, and the harakat render without clipping (line-height ≥1.7).
- [ ] Articles render at 60% opacity. Accents (á, à, ï, l·l, ç) render correctly in every font.
- [ ] No layout shift: skeletons match the final geometry. Font loading uses `size-adjust` fallbacks. CLS < 0.02 in Lighthouse.
- [ ] Skeletons appear only after 150ms and never flash for fast loads.
- [ ] Tab bar respects `env(safe-area-inset-bottom)`. Sticky action bars sit above it. Nothing is hidden under the iOS home indicator.
- [ ] Mobile inputs are ≥16px (no iOS zoom). Typed answer inputs disable autocorrect and autocapitalize.
- [ ] Every interactive element has hover (desktop), pressed, focus-visible and disabled states.
- [ ] All counts use tnum and don't jitter while animating.
- [ ] Hairlines are 1px `--border`. No double borders where cards stack (use dividers in groups).
- [ ] Dark mode: no pure black or white. Shadows are swapped for surface steps. Tints come from the dark set. Images and emoji are not inverted.
- [ ] DiffWord: the reference form is never highlighted. Divergent pairs (ratio > 0.6) show the chip, not letter noise.
- [ ] No red on wrong answers in Study or Scenarios (only Again-button text and trap/false-friend elements use `--danger`).
- [ ] AudioButton shows the saffron fallback dot when the device voice is used. The equaliser stops when audio ends or on navigation.
- [ ] Every list has an empty state with copy from §2 (or in that voice). Every fetch has an error state with Retry.
- [ ] Keyboard pass: complete a study session, a triage batch and a scenario with keys only. `?` lists every binding that works.
- [ ] Reduced motion pass: toggle the OS setting, then confirm no transforms, count-ups or loops remain.
- [ ] Line lengths: sentences ≤ 72ch, body ≤ 680px.
- [ ] Copy: one `!` per screen at most, no "Oops", no emoji in UI chrome, sentence case everywhere except captions.
- [ ] Lighthouse: Accessibility ≥ 95, PWA installable, contrast audit clean in both themes.
