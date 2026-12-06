# Pont API contract v1 (frozen; backend implements it, frontend consumes it)

- Base path: `/api/v1`. JSON uses camelCase keys. Pydantic models use `alias_generator=to_camel` with `populate_by_name=True`.
- Single user: the backend has one seeded user (`id=1`), and every user table carries `user_id`. There is no auth.
- Errors: `{"detail": string}` with the right HTTP status.
- The content is in `content/` and the schema in `content_schema/`. Concept/rule/false-friend/scenario ids come from the content files and are stable string slugs.

## Shared types (TypeScript notation)

```ts
type Lang = "en" | "fr" | "ar" | "es" | "ca" | "it";
type Target = "es" | "ca" | "it";
type Known = "en" | "fr" | "ar";
type Register = "formal" | "neutral" | "informal" | "slang";
type Gender = "m" | "f" | "mf";
type LinkType = "cognate" | "partial_cognate" | "loan" | "false_friend" | "calque" | "divergent";

// transfer label derived from score + links (see "Transfer score")
type TransferLabel = "free" | "bridge" | "new" | "trap";

interface Transfer {
  score: number;                 // 0..100: how easy this target form is for THIS learner
  label: TransferLabel;
  via: Known | Target | null;    // best bridge language
  viaWord: string | null;        // the word in `via` that bridges
  ruleId: string | null;         // sound rule that explains the bridge, if any
}

interface FormLite { lemma: string; gender: Gender | null; article: string | null }
interface Form extends FormLite {
  plural: string | null; ipa: string | null; register: Register; alt: string[];
  vocalized: string | null; note: string | null;
}

interface CardStateLite { state: "new" | "learning" | "review" | "relearning"; due: string /*ISO*/ }

interface ConceptSummary {
  id: string; theme: string; subtheme: string; pos: string; cefr: string; freq: number;
  emoji: string | null; glossEn: string; packs: string[];
  forms: Record<Lang, FormLite>;
  transfer: Record<Target, Transfer>;
  // per target: best card state across that target's card kinds, or null if not studied
  study: Record<Target, CardStateLite | null>;
  triaged: Record<Target, "known" | "learn" | null>;
}

interface Etymology {
  langs: Lang[]; sourceLang: string; form: string; formNative: string | null;
  gloss: string | null; note: string | null; confidence: "high" | "medium" | "low";
}
interface Link { a: Lang; b: Lang; type: LinkType; note: string | null }

interface Highlight { start: number; end: number }        // char offsets in `text[lang]`
interface Example {
  id: string;                        // "<conceptId>#<index>"
  register: Register;
  text: Record<Lang, string>;        // brackets removed
  highlight: Partial<Record<Target, Highlight>>;
}

interface RuleMatch { ruleId: string; title: string; fromLang: Lang; toLang: Lang; source: string; target: string }

interface FalseFriend {
  id: string; word: string; lang: Target; realMeaningEn: string;
  looksLike: string; looksLikeLang: Lang; looksLikeMeaningEn: string;
  sayInstead: string; explanationEn: string; trapSentence: string; correctSentence: string;
  severity: 1 | 2 | 3;
}

interface ConceptDetail extends Omit<ConceptSummary, "forms"> {
  forms: Record<Lang, Form>;
  note: string | null;
  etymology: Etymology[];
  links: Link[];
  examples: Example[];
  ruleMatches: RuleMatch[];          // sound rules whose regex maps a known/sibling form of this concept to a target form
  falseFriends: FalseFriend[];       // false friends whose word or sayInstead matches a target form of this concept
  siblings: { prev: string | null; next: string | null };   // neighbour ids in the same subtheme (for ←/→ navigation)
}

interface ThemeSummary {
  id: string; order: number; emoji: string; title: Record<Lang, string>; descriptionEn: string;
  subthemes: { id: string; title: string; count: number }[];
  conceptCount: number;
  progress: Record<Target, { studied: number; known: number; mature: number }>; // known = triaged known
}
interface Pack { id: string; order: number; emoji: string; titleEn: string; descriptionEn: string; context: "es" | "ca" | "it" | "all"; conceptCount: number }

interface Settings {
  focusLang: Target;                 // default "es"
  phase: "spain" | "italy";          // default "spain": target order es, ca, it (italy: it, es, ca)
  visibleTargets: Target[];          // default ["es","ca","it"]
  knownOrder: Known[];               // default ["fr","en","ar"]
  registerDefault: "formal" | "informal";
  dailyNewLimit: number;             // default 15
  theme: "system" | "light" | "dark";
  autoplayAudio: boolean;            // default true: words autoplay in premium voice (within budget); sentences only if premiumAudioForSentences; autoplay never uses the device voice
  showIpa: boolean;                  // default true
  showArabicVocalized: boolean;      // default true
  premiumAudioForSentences: boolean; // default false: example sentences use the browser voice unless cached
}
```

## Transfer score (computed by the backend at seed time and stored)
For each target form `t` of a concept:
1. Known bridges: for `k` in (fr, en), `sim_k = 1 - lev(norm(t), norm(k)) / max(len)`. `norm` lowercases, strips accents and the article, and takes the first word for long phrases. For each sound rule with `from_lang=k, to_lang=t.lang`, also compute `sim` against `rule.apply(k_lemma)` and keep the best, recording `ruleId`.
2. Arabic: if a `loan` link exists between `t.lang` and `ar`, or an etymology with `source_lang=ar` covers `t.lang` with confidence ≠ low, then `sim_ar = 0.85`.
3. Sibling bridge (score reduced): the similarity to the other targets × 0.6. This is used for the `via` hint only if it beats the known languages.
4. Score = round(100 × max(sim)). Link adjustments: an explicit `cognate` with fr/en adds 10 (capped at 100); `partial_cognate` adds 5; a `false_friend` link involving `t.lang` caps the score at 35 and sets label `trap`.
5. Label: `trap` if there is a false friend; else `free` if score ≥ 75; `bridge` if 45–74; `new` if below 45.

## Endpoints

### Meta and browsing
- `GET /health` returns `{status:"ok", db:boolean, content:{concepts:number, scenarios:number}}`
- `GET /meta` returns `{themes: ThemeSummary[], packs: Pack[], counts: {concepts, examples, scenarios, rules, falseFriends}, tts: {provider:"elevenlabs"|"none", monthlyBudget:number, usedThisMonth:number}}`
- `GET /themes/{themeId}` returns `{theme: ThemeSummary, concepts: ConceptSummary[]}`, ordered by subtheme order, then freq desc, then id
- `GET /packs/{packId}` returns `{pack: Pack, concepts: ConceptSummary[]}`
- `GET /concepts?theme=&subtheme=&pack=&cefr=&label=&lang=&limit=50&offset=0` returns `{items: ConceptSummary[], total:number}`. `label` filters `transfer[lang].label` (lang defaults to focusLang).
- `GET /concepts/{id}` returns `ConceptDetail` (404 if unknown)
- `GET /search?q=&limit=20` returns `{items: {conceptId, lang: Lang, matched: string, glossEn, emoji, theme}[]}`. Search is accent-insensitive and harakat-insensitive (Arabic diacritics are stripped), over lemma, alt and gloss in all 6 languages. Prefix matches rank first, then substring matches.

### Parallel view
- `GET /parallel?theme=&subtheme=&q=&contrast=all|diverge|false_friend|arabic_loan&limit=100&offset=0` returns rows with all six forms (`lemma, article, gender, ipa, vocalized`), `links`, `falseFriendLangs`, `arabicLoan` and `targetsDiverge` (ES/CA/IT lemmas differ after accent folding). Powers the `/parallel` table.

### Transfer views
- `GET /rules` returns `{items: {id, title, fromLang, toLang, category, reliability, explanationMd, examples:{source,target,glossEn,exception}[], coverage:number}[]}`. `coverage` is how many concept forms the rule explains.
- `GET /rules/{id}` returns the same object plus `concepts: ConceptSummary[]` (the concepts it explains).
- `GET /false-friends?lang=` returns `{items: FalseFriend[]}`
- `GET /loans` returns `{items: {concept: ConceptSummary, etymology: Etymology}[]}`: concepts with Arabic etymology (confidence high or medium). For each, show which targets kept the Arabic word.
- `GET /divergences?theme=` returns `{items: {concept: ConceptSummary, note: string|null}[]}`: concepts that have `divergent` links between targets.

### Triage ("Free Words" inbox)
- `GET /triage/next?lang=es&limit=30` returns `{items: ConceptSummary[], remaining:number}`. These are concepts not yet triaged or studied for `lang`, sorted by freq desc, then transfer score desc.
- `POST /triage` `{conceptId, lang, verdict:"known"|"learn"}` returns `{ok:true}`. Verdict `learn` creates SRS cards (recognize, produce, listen) for that concept + lang. Verdict `known` records it, and it counts towards "known by transfer".

### Spaced repetition (FSRS via the `fsrs` package, py-fsrs ≥ 4)
- Card kinds: `recognize` (see the target form, recall the meaning), `produce` (see EN/FR/AR anchors, type the target form), `listen` (hear the target form, recall the meaning).
- `POST /srs/cards` `{conceptIds:string[], lang:Target}` returns `{created:number}`. It is idempotent.
- `GET /srs/queue?lang=&limit=50` returns `{items: QueueItem[], dueCount:number, newCount:number}`. Due cards come first (ordered by due date), then new cards up to `dailyNewLimit` minus the new cards already introduced today. Kinds are interleaved so the same concept never appears twice in a row.
  ```ts
  interface QueueItem { cardId: number; kind: "recognize"|"produce"|"listen"; lang: Target;
    state: string; concept: ConceptDetail }
  ```
- `POST /srs/check` `{cardId, answer}` returns `{verdict:"exact"|"accent"|"close"|"wrong"|"sibling", expected:string, accepted:string[], sibling: {lang:Target, form:string}|null, suggestedRating:1|2|3|4}`. Grading against lemma + alt, with or without the article:
  - exact: suggested rating 3
  - accent (only accents differ): 3
  - close (Levenshtein ≤ 1 for length ≤ 5, ≤ 2 for longer): 2
  - sibling (the answer matches the form in another target language, e.g. typed "olio" for es): 1
  - wrong: 1

  A sibling verdict is the **interference** signal.
- `POST /srs/review` `{cardId, rating:1|2|3|4, durationMs, answer?:string, interferenceLang?:Target}` returns `{cardId, due:string, intervalDays:number, state:string}`. It stores an `srs_review` row (with interference_lang).
- `GET /srs/stats` returns:
  ```ts
  { dueToday:number; newToday:number; reviewsToday:number; streakDays:number; retention30d:number|null;
    byLang: Record<Target,{total:number; new:number; learning:number; review:number; mature:number}>;
    heatmap: {date:string; count:number}[];          // last 120 days
    forecast: {date:string; due:number}[] }           // next 14 days
  ```

### Progress
- `GET /progress` returns:
  ```ts
  { byLang: Record<Target, { freeWordsPct:number;   // % of all concepts with label free (what you can already read)
                             knownCount:number; studiedCount:number; matureCount:number }>;
    interference: { expectedLang:Target; givenLang:Target; conceptId:string; expected:string; given:string; count:number }[];  // top 20
    byTheme: { themeId:string; studiedPct: Record<Target, number> }[] }
  ```

### Drills (generated from the content, no LLM)
- `GET /drills/decoder?lang=es&n=10` returns `{items: {ruleId, ruleTitle, explanationMd, fromLang, source, glossEn, answer, options:string[]}[]}`. Items come from rule examples (not exceptions) and concept forms the rule maps. There are 4 options: the answer, 2 distractors made by applying wrong rules or sibling forms, and 1 random target lemma. Options are shuffled.
- `GET /drills/minefield?lang=es&n=10` returns `{items: {falseFriend: FalseFriend, sentence:string, isTrap:boolean}[]}`, about 60% traps (the trap sentence) and 40% safe (the correct sentence). The user judges "correct?" and sees the explanation.
- `GET /drills/spot?n=10` returns `{items: {exampleId:string, conceptId:string, lang:Target, text:string, options:Target[], tell:string}[]}`. The user listens to `text` and picks the language. `tell` is a short generated hint about what gives it away (for example, a word with `·l` or `ny` means ca; final `-zione` means it; `ñ` / `¿` / `-ción` means es; ca articles `el`/`els` with final consonants; it articles `il`/`gli`/`lo`).

### Scenarios
- `GET /scenarios` returns `{items: {id, titleEn, emoji, context, langs:Target[], theme, cefr, npcRoleEn, nodeCount:number, lastRun:{outcome:string, finishedAt:string, score:number}|null}[]}`
- `GET /scenarios/{id}` returns the full scenario in camelCase (same shape as the content schema: `nodes[].choices[]`, etc.)
- `POST /scenarios/{id}/runs` `{lang:Target, path:string[], qualities:("best"|"ok"|"wrong")[], outcome:"success"|"partial"|"fail"}` returns `{id:number, score:number}`. Score = round(100 × mean(best=1, ok=0.6, wrong=0)).

### Audio (ElevenLabs, cached, with a budget)
- `GET /audio?ref=<ref>&generate=true|false` returns `{url: string|null, text: string, lang: Target|Lang, cached: boolean, reason: null|"budget"|"quota"|"disabled"|"error"|"not_cached"}`
  - Refs: `c:<conceptId>:<lang>` (the lemma; for nouns, article + lemma is spoken), `x:<exampleId>:<lang>`, `n:<scenarioId>:<nodeId>:<lang>`, `k:<scenarioId>:<keyPhraseIdx>:<lang>`, `f:<falseFriendId>:trap|correct`. The server resolves the text itself, so arbitrary text is never synthesized.
  - `url` points at `/media/audio/<aa>/<bb>/<hash>.mp3`, served by nginx from the shared volume (and by FastAPI StaticFiles in dev).
  - With `generate=false`, the server only returns cached audio and never spends budget. The frontend always requests with `generate=true` and shows an error toast for any non-null `reason`; there is no browser-voice fallback.
- Voices and models: es `UOIqAnmS11Reiei1Ytkc` (female) / `t9LRTh3y1ioN00e9wsNh` (male); ca `22wGiua3VrViwSfoX1vU` / `Qf6wJh7xW5d5QXlxHMqf`; it `gfKKsLN1k0oYYN9n2dXX` / `W71zT1VwIFFx3mMGH2uZ`. Model `eleven_flash_v2_5` for es/it, `eleven_v4_turbo` for ca. Always send `language_code`. Output `mp3_44100_64`. Scenario nodes use the voice that matches `npc_voice`; narrator nodes use the other gender.
- Budget: `TTS_MONTHLY_CHAR_BUDGET` (env, default 15000). Characters are counted per calendar month in the `tts_usage` table. When the budget is exceeded, the server returns `url:null, reason:"budget"`.
- Only `es`, `ca` and `it` are sent to ElevenLabs. Known languages (en, fr, ar) have no audio (`url:null, reason:"disabled"`). `reason:"quota"` means ElevenLabs rejected the request (HTTP 401/402/403/429: key invalid or credits exhausted); characters are refunded on any failure.

### Settings and flags
- `GET /settings` returns `Settings`. `PUT /settings` takes a partial `Settings` and returns `Settings`.
- `POST /flags` `{targetType:"concept"|"example"|"scenario"|"false_friend"|"rule"|"general", targetId:string, message:string}` returns `{id:number}`.


## v1.1 changes

All changes are backward compatible unless marked **(changed)**. Field names are camelCase on the wire. Labels such as P0-n / bug #n are historical review ids, kept only for cross-reference.

### Today / stats (P0-1, P0-2, bug 1)
`GET /srs/stats?lang=` gains an optional `lang` (default: `focusLang`) used for the "available" numbers below. Existing fields are unchanged; `newToday` still means "new cards first reviewed today" (what was *done*).

New fields on the `Stats` object:
```ts
{ dueNow: number;            // cards of `lang` with state != new and due <= now (siblings buried, see queue rules)
  newAvailable: number;      // new cards of `lang` that can be introduced right now (after staging, bury and the daily cap)
  dailyNewLimit: number;     // the user's setting
  introducedToday: number;   // same value as newToday (alias with a clearer name)
  estimatedMinutes: number;  // ceil((dueNow + newAvailable) * 15 / 60)
  totalCards: number;        // all srs cards for `lang`
  triagedCount: number;      // triage decisions for `lang`
  untriagedRemaining: number;// concepts with neither a triage decision nor a card for `lang`
  todayState: "first_run" | "queue_ready" | "triage_left" | "all_clear" }
```
`todayState`: `first_run` = `totalCards == 0 && triagedCount == 0`; else `queue_ready` if `dueNow + newAvailable > 0`; else `triage_left` if `untriagedRemaining > 0`; else `all_clear`. Today's review card reads `{dueNow} due · {newAvailable} new`; the tab badge uses `dueNow + newAvailable`. `GET /srs/queue` `dueCount` / `newCount` equal `dueNow` / `newAvailable`.

### Card staging and queue rules (P0-3, bug 8, bug 19)
Cards are still created three per concept (idempotent `POST /srs/cards`, unchanged), but the **queue** applies these rules:
- A `new` `listen` or `produce` card is eligible only if the concept's `recognize` card (same lang) has a review rated >= 3 (Good) that happened on an **earlier local day** (so the earliest is tomorrow). `recognize` cards are always eligible.
- At most **one card per concept** appears in a queue response (due cards win over new; then the earliest due; then kind order recognize, listen, produce).
- A card is buried for the rest of the day if a card of a *different kind* of the same concept was reviewed today.
- `produce` cards are skipped when the normalised EN gloss equals the target lemma (bug 19, e.g. "no").
- Order: new and review alternate 1 new : 3 due when both exist; no two consecutive items share a concept.
- `newCount` / `newAvailable` count new cards after staging and the `dailyNewLimit - introducedToday` cap (so a limit of 15 means 15 words).

`QueueItem` gains `intervals: Record<"1"|"2"|"3"|"4", number>`: the seconds until the next due date for each rating (FSRS preview), for the rating bar ("<1m / 6m / 2d / 8d").
`Queue` gains `newAvailable` (= `newCount`) and `dueNow` (= `dueCount`).

### Check / interference (P0-6, bug 4)
`POST /srs/check` response:
- `expected` is `article + lemma` exactly once (never "el el formulario"; an article already present in the lemma is not repeated). New: `expectedLemma: string` (no article) and `expectedArticle: string|null`.
- `sibling` (when verdict is `sibling`) is `{lang: Target, form: string, article: string|null, display: string, note: string|null}`. `lang` is the language whose form the user actually typed, `form` is that lemma without article, `display` is article + lemma (once). `note` is the note of the `divergent` / `false_friend` / `partial_cognate` link whose `{a, b}` equals `{card.lang, sibling.lang}`, or `null` when none exists (the frontend then writes "{SiblingName}: {given} · {FocusName}: {expected}.").
- `GET /progress` `interference[].expected` / `.given` are lemmas without articles (unchanged).

### Progress / Signature A (P0-11, bug 11)
`GET /progress` `byLang[lang]` **(changed)**: `freeWordsPct` is now an **integer** (rounded, half up) so Today and Progress show the same number. New fields:
```ts
{ freeWordsPct: number;        // integer, % of all concepts whose form in this lang is label "free" (>= 75)
  freeWordsPctRaw: number;     // unrounded float
  bridgeWordsPct: number;      // integer, % labelled "bridge" (45..74)
  bridgeWordsPctRaw: number;
  readablePct: number;         // integer, round(freeRaw + bridgeRaw): "reachable with one rule or anchor"
  newWordsPct: number;         // integer, label "new"
  trapWordsPct: number;        // integer, label "trap"
  counts: { free: number; bridge: number; new: number; trap: number; total: number };
  viaCounts: Record<string, number>; } // words per `via` language (fr/en/ar/es/ca/it/...), over free + bridge words
```
The contribution bars use `viaCounts` ("{n} words"). Percentages are of the total number of concepts (`counts.total`). Rounding of the parts can differ from `readablePct` by 1; show `readablePct` for the combined number.

### Triage counters (P0-8, bug 6)
`GET /triage/next` response gains:
```ts
{ remaining: number;           // unchanged: untriaged, uncarded concepts for lang
  total: number;               // all concepts
  knownCount: number;          // decisions with verdict "known" for lang
  learnCount: number;          // decisions with verdict "learn" for lang
  remainingByLabel: { free: number; bridge: number; new: number; trap: number } }
```
"Inbox zero." is only valid when `remaining == 0`. The frontend counts `known` verdicts itself for the "10 more words you already had" interstitial.

### Scenarios (P0-4, P0-5, bug 2, P1-14, P1-21)
- `GET /scenarios/{id}` adds, at the top level:
  - `conceptIds: string[]`: concepts whose lemma (any scenario language, article stripped, accent- and case-insensitive, whole-word/phrase match) appears in a key phrase or in node text/choices. Key-phrase matches come first, then by `freq` desc, then id; at most 30.
  - `keyConceptIds: string[]`: the subset of `conceptIds` found in the key phrases (same order). Use this for "Study key phrases" / "Add {n} to study".
  - `outcomeEn: {success?: string, partial?: string, fail?: string}`: the English line of the first terminal node for each outcome that exists in the script (the scenario's own ending). Fall back to the generic headlines from the critique when a key is missing.
  - Each terminal node (`choices` empty) also has `outcome` (already) and gets `endingEn` equal to its `en`.
- `GET /scenarios?context=` optional filter (`spain|barcelona|italy`). **(changed)** default order is now by phase: for `settings.phase == "spain"` the contexts sort `spain, barcelona, italy`; for `italy` they sort `italy, spain, barcelona`; within a context by `cefr`, then `id`. `ScenarioSummary` adds `conceptCount: number` (length of `keyConceptIds`).
- `GET /concepts/{id}/scenarios` returns `{items: {id, titleEn, emoji, context, cefr}[]}`: scenarios whose text contains the concept (same matching as `conceptIds`). Used for "IN SCENARIOS".
- `POST /scenarios/{id}/runs` is unchanged; the frontend should call it automatically on reaching the ending.

### Decoder (P0-10, signature moment D, bug 10)
`GET /drills/decoder?lang=&n=&seed=` **(changed)**:
- Items come in **rule blocks** of 3 or 4 consecutive items with the same `ruleId` (n=10 gives 3 blocks: 4, 3, 3). The block order is shuffled by `seed`.
- `options` (4 entries, shuffled) are: the answer, plus 3 plausible distractors for the **same source word**: a sibling form of the same concept (e.g. CA *reclamació*), half-applied rule forms (accent removed or moved, ending swapped, another rule applied) and the unchanged source word (when it differs from the answer). No unrelated random words. Generated distractors are within 3 characters (or 30%) of the answer's length.
- New item fields:
  ```ts
  { unlockCount: number;      // concepts the rule matches in lang that are neither triaged "known" nor carded
    block: { index: number; position: number; size: number };  // 0-based block index and position inside the block
    optionKinds: ("answer"|"sibling"|"half_rule"|"wrong_rule"|"accent"|"unchanged")[];  // parallel to options
    split: { sourceStem: string; sourceTail: string; answerStem: string; answerTail: string } }  // for the "réclama|tion → reclama|ción" visual
  ```
  Existing fields (`ruleId, ruleTitle, explanationMd, fromLang, source, glossEn, answer, options`) are unchanged.

### Spot (P1-29)
`SpotItem` gains `tellSpan: {start: number, end: number} | null`: the character range of `text` that triggered `tell` (giveaway letters to highlight).

### Contrast drill (P1-27)
`GET /drills/contrast?lang=&n=10&seed=` returns `{unlocked: boolean, items: ContrastItem[]}`:
```ts
ContrastItem { conceptId: string; glossEn: string; emoji: string|null;
  options: {lang: Target, lemma: string, article: string|null, display: string}[];  // exactly 2, shuffled: [focus form, sibling form]
  answerLang: Target;       // = lang
  note: string|null;        // the divergent/false-friend note for the pair
  source: "interference" | "divergent" }
```
`unlocked` is true when at least one interference review exists (`srs_review.interference_lang` not null) for `lang`. Items come from the user's interference pairs first, then from `divergent` links in themes where the user has cards. When locked, `items` is `[]`.

### Study summary (P1-26)
`GET /srs/summary?since=<ISO datetime>&lang=` (default `since` = start of the local day) returns:
```ts
{ since: string; reviewed: number; again: number; hard: number; good: number; easy: number;
  newIntroduced: number;   // cards first reviewed since `since`
  interference: {expectedLang: Target, givenLang: Target, conceptId: string, expected: string, given: string}[];  // lemmas without articles
  bridges: {via: string, count: number}[];       // top 3 transfer `via` among the concepts reviewed
  rules: {ruleId: string, title: string, count: number}[] }  // top 3 rules among those concepts
```
This lets the summary survive leaving and resuming the same day.

### Lab: rules (bug 12, P1-31)
`GET /rules` / `GET /rules/{id}`: `coverage` is now computed by *ending agreement*: a rule explains a concept when its pattern matches the source form and either the rewritten word equals the target form (accent-insensitive) or the target ends with the rewritten ending (and is >= 60% similar). Word-initial rules (`^ll -> pl`) compare the beginning instead. Rules that still show 0 (`en_ism_es`, `fr_ct_it`) have no matching concept in the content, so hide coverage when it is 0. Rules with 0 coverage are rare; hide coverage when it is 0. `RuleOut` gains `example: {source, target, glossEn} | null` (the first non-exception example) for the row sub-line. The seeder recomputes coverage and `rule_concept` on start.

### Lab: Al-Andalus loans (P1-32, bug 13)
`GET /loans` **(changed)**: items are deduped by Arabic etymon and sorted: kept by all three targets first, then `freq` desc, then id.
```ts
LoanItem { concept: ConceptSummary;      // representative concept for the etymon: shortest Spanish lemma (hasta over hasta luego), then freq desc
  etymology: Etymology;                  // its main Arabic etymology (most langs), contains form (transliteration), formNative, gloss
  etymologies: Etymology[];              // all Arabic etymologies of the concept (e.g. naranja es+it nāranj, ca turunja)
  kept: Record<Target, boolean>;         // true iff that target is in `langs` of any Arabic etymology (confidence high|medium) of the concept
  keptLangs: Target[];
  alsoIn: ConceptSummary[] }             // other concepts sharing the same etymon (hasta luego, hasta mañana), not repeated as rows
```

### Misc
- `GET /srs/queue` and `GET /srs/stats` accept `lang`; unknown values are 422 as before.
