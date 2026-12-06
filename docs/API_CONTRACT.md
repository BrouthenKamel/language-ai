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
  autoplayAudio: boolean;            // default true: autoplay uses only cached audio, it never spends budget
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
- `GET /audio?ref=<ref>&generate=true|false` returns `{url: string|null, text: string, lang: Target|Lang, cached: boolean, reason: null|"budget"|"disabled"|"error"|"not_cached"}`
  - Refs: `c:<conceptId>:<lang>` (the lemma; for nouns, article + lemma is spoken), `x:<exampleId>:<lang>`, `n:<scenarioId>:<nodeId>:<lang>`, `k:<scenarioId>:<keyPhraseIdx>:<lang>`, `f:<falseFriendId>:trap|correct`. The server resolves the text itself, so arbitrary text is never synthesized.
  - `url` points at `/media/audio/<aa>/<bb>/<hash>.mp3`, served by nginx from the shared volume (and by FastAPI StaticFiles in dev).
  - With `generate=false`, the server only returns cached audio and never spends budget. The frontend falls back to `speechSynthesis` with the right BCP-47 code (`es-ES`, `ca-ES`, `it-IT`, `fr-FR`, `en-GB`, `ar-SA`) whenever `url` is null.
- Voices and models: es `UOIqAnmS11Reiei1Ytkc` (female) / `t9LRTh3y1ioN00e9wsNh` (male); ca `22wGiua3VrViwSfoX1vU` / `Qf6wJh7xW5d5QXlxHMqf`; it `gfKKsLN1k0oYYN9n2dXX` / `W71zT1VwIFFx3mMGH2uZ`. Model `eleven_flash_v2_5` for es/it, `eleven_v4_turbo` for ca. Always send `language_code`. Output `mp3_44100_64`. Scenario nodes use the voice that matches `npc_voice`; narrator nodes use the other gender.
- Budget: `TTS_MONTHLY_CHAR_BUDGET` (env, default 15000). Characters are counted per calendar month in the `tts_usage` table. When the budget is exceeded, the server returns `url:null, reason:"budget"`.
- Only `es`, `ca` and `it` are sent to ElevenLabs. Known languages always use the browser voice (`url:null, reason:"disabled"`).

### Settings and flags
- `GET /settings` returns `Settings`. `PUT /settings` takes a partial `Settings` and returns `Settings`.
- `POST /flags` `{targetType:"concept"|"example"|"scenario"|"false_friend"|"rule", targetId:string, message:string}` returns `{id:number}`.
