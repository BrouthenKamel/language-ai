export type Lang = "en" | "fr" | "ar" | "es" | "ca" | "it";
export type Target = "es" | "ca" | "it";
export type Known = "en" | "fr" | "ar";
export type Register = "formal" | "neutral" | "informal" | "slang";
export type Gender = "m" | "f" | "mf";
export type LinkType = "cognate" | "partial_cognate" | "loan" | "false_friend" | "calque" | "divergent";
export type TransferLabel = "free" | "bridge" | "new" | "trap";

export const TARGETS: Target[] = ["es", "ca", "it"];
export const ALL_LANGS: Lang[] = ["es", "ca", "it", "fr", "en", "ar"];

export interface Transfer {
  score: number;
  label: TransferLabel;
  via: Known | Target | null;
  viaWord: string | null;
  ruleId: string | null;
}

export interface FormLite {
  lemma: string;
  gender: Gender | null;
  article: string | null;
}
export interface Form extends FormLite {
  plural: string | null;
  ipa: string | null;
  register: Register;
  alt: string[];
  vocalized: string | null;
  note: string | null;
}

export type CardState = "new" | "learning" | "review" | "relearning";
export interface CardStateLite {
  state: CardState;
  due: string;
}

export interface ConceptSummary {
  id: string;
  theme: string;
  subtheme: string;
  pos: string;
  cefr: string;
  freq: number;
  emoji: string | null;
  glossEn: string;
  packs: string[];
  forms: Record<Lang, FormLite>;
  transfer: Record<Target, Transfer>;
  study: Record<Target, CardStateLite | null>;
  triaged: Record<Target, "known" | "learn" | null>;
}

export interface Etymology {
  langs: Lang[];
  sourceLang: string;
  form: string;
  formNative: string | null;
  gloss: string | null;
  note: string | null;
  confidence: "high" | "medium" | "low";
}
export interface Link {
  a: Lang;
  b: Lang;
  type: LinkType;
  note: string | null;
}

export interface Highlight {
  start: number;
  end: number;
}
export interface Example {
  id: string;
  register: Register;
  text: Record<Lang, string>;
  highlight: Partial<Record<Target, Highlight>>;
}

export interface RuleMatch {
  ruleId: string;
  title: string;
  fromLang: Lang;
  toLang: Lang;
  source: string;
  target: string;
}

export interface FalseFriend {
  id: string;
  word: string;
  lang: Target;
  realMeaningEn: string;
  looksLike: string;
  looksLikeLang: Lang;
  looksLikeMeaningEn: string;
  sayInstead: string;
  explanationEn: string;
  trapSentence: string;
  correctSentence: string;
  severity: 1 | 2 | 3;
}

export interface ConceptDetail extends Omit<ConceptSummary, "forms"> {
  forms: Record<Lang, Form>;
  note: string | null;
  etymology: Etymology[];
  links: Link[];
  examples: Example[];
  ruleMatches: RuleMatch[];
  falseFriends: FalseFriend[];
  siblings: { prev: string | null; next: string | null };
}

export interface ThemeSummary {
  id: string;
  order: number;
  emoji: string;
  title: Record<Lang, string>;
  descriptionEn: string;
  subthemes: { id: string; title: string; count: number }[];
  conceptCount: number;
  progress: Record<Target, { studied: number; known: number; mature: number }>;
}
export interface Pack {
  id: string;
  order: number;
  emoji: string;
  titleEn: string;
  descriptionEn: string;
  context: "es" | "ca" | "it" | "all";
  conceptCount: number;
}

export interface Settings {
  focusLang: Target;
  phase: "spain" | "italy";
  visibleTargets: Target[];
  knownOrder: Known[];
  registerDefault: "formal" | "informal";
  dailyNewLimit: number;
  theme: "system" | "light" | "dark";
  autoplayAudio: boolean;
  showIpa: boolean;
  showArabicVocalized: boolean;
  premiumAudioForSentences: boolean;
}

export interface Meta {
  themes: ThemeSummary[];
  packs: Pack[];
  counts: { concepts: number; examples: number; scenarios: number; rules: number; falseFriends: number };
  tts: { provider: "elevenlabs" | "none"; monthlyBudget: number; usedThisMonth: number };
}

export interface ConceptList {
  items: ConceptSummary[];
  total: number;
}

export interface SearchHit {
  conceptId: string;
  lang: Lang;
  matched: string;
  glossEn: string;
  emoji: string | null;
  theme: string;
}

export interface RuleExample {
  source: string;
  target: string;
  glossEn: string;
  exception: boolean;
}
export interface Rule {
  id: string;
  title: string;
  fromLang: Lang;
  toLang: Lang;
  category: string;
  reliability: string;
  explanationMd: string;
  examples: RuleExample[];
  coverage: number;
  /** v1.1: first non-exception example */
  example?: { source: string; target: string; glossEn: string } | null;
}
export interface RuleDetail extends Rule {
  concepts: ConceptSummary[];
}
export interface LoanItem {
  concept: ConceptSummary;
  etymology: Etymology;
  /** v1.1 */
  etymologies?: Etymology[];
  kept?: Record<Target, boolean>;
  keptLangs?: Target[];
  alsoIn?: ConceptSummary[];
}
export interface DivergenceItem {
  concept: ConceptSummary;
  note: string | null;
}

export type Verdict = "known" | "learn";
export type CardKind = "recognize" | "produce" | "listen";
export interface QueueItem {
  cardId: number;
  kind: CardKind;
  lang: Target;
  state: string;
  concept: ConceptDetail;
  /** Preview of the next interval per rating, in seconds (optional: v1.1). */
  intervals?: Partial<Record<1 | 2 | 3 | 4, number>>; // JSON keys "1".."4"
}
export interface Queue {
  items: QueueItem[];
  dueCount: number;
  newCount: number;
  dueNow?: number;
  newAvailable?: number;
}
export type CheckVerdict = "exact" | "accent" | "close" | "wrong" | "sibling";
export type Rating = 1 | 2 | 3 | 4;
export interface CheckResult {
  verdict: CheckVerdict;
  expected: string;
  accepted: string[];
  /** v1.1: lemma/article split and sibling note */
  expectedLemma?: string;
  expectedArticle?: string | null;
  sibling: { lang: Target; form: string; article?: string | null; display?: string; note?: string | null } | null;
  suggestedRating: Rating;
}
export interface ReviewBody {
  cardId: number;
  rating: Rating;
  durationMs: number;
  answer?: string;
  interferenceLang?: Target;
}
export interface ReviewResult {
  cardId: number;
  due: string;
  intervalDays: number;
  state: string;
}
export interface SrsStats {
  dueToday: number;
  newToday: number;
  reviewsToday: number;
  streakDays: number;
  retention30d: number | null;
  byLang: Record<Target, { total: number; new: number; learning: number; review: number; mature: number }>;
  heatmap: { date: string; count: number }[];
  forecast: { date: string; due: number }[];
  /** v1.1 */
  dueNow?: number;
  newAvailable?: number;
  dailyNewLimit?: number;
  introducedToday?: number;
  estimatedMinutes?: number;
  totalCards?: number;
  triagedCount?: number;
  untriagedRemaining?: number;
  todayState?: "first_run" | "queue_ready" | "triage_left" | "all_clear";
}
export interface LangProgress {
  freeWordsPct: number;
  knownCount: number;
  studiedCount: number;
  matureCount: number;
  /** v1.1 */
  bridgeWordsPct?: number;
  readablePct?: number;
  newWordsPct?: number;
  trapWordsPct?: number;
  counts?: { free: number; bridge: number; new: number; trap: number; total: number };
  viaCounts?: Record<string, number>;
}
export interface Progress {
  byLang: Record<Target, LangProgress>;
  interference: {
    expectedLang: Target;
    givenLang: Target;
    conceptId: string;
    expected: string;
    given: string;
    count: number;
  }[];
  byTheme: { themeId: string; studiedPct: Record<Target, number> }[];
}

export interface DecoderItem {
  ruleId: string;
  ruleTitle: string;
  explanationMd: string;
  fromLang: Lang;
  source: string;
  glossEn: string;
  answer: string;
  options: string[];
  /** v1.1 */
  unlockCount?: number;
  block?: { index: number; position: number; size: number };
  optionKinds?: ("answer" | "sibling" | "half_rule" | "wrong_rule" | "accent" | "unchanged")[];
  split?: { sourceStem: string; sourceTail: string; answerStem: string; answerTail: string };
}
export interface MinefieldItem {
  falseFriend: FalseFriend;
  sentence: string;
  isTrap: boolean;
}
export interface SpotItem {
  exampleId: string;
  conceptId: string;
  lang: Target;
  text: string;
  options: Target[];
  tell: string;
  /** v1.1: giveaway letters in `text` */
  tellSpan?: { start: number; end: number } | null;
}
export interface ContrastItem {
  conceptId: string;
  glossEn: string;
  emoji: string | null;
  options: { lang: Target; lemma: string; article: string | null; display: string }[];
  answerLang: Target;
  note: string | null;
  source: "interference" | "divergent";
}
export interface SrsSummary {
  since: string;
  reviewed: number;
  again: number;
  hard: number;
  good: number;
  easy: number;
  newIntroduced: number;
  interference: { expectedLang: Target; givenLang: Target; conceptId: string; expected: string; given: string }[];
  bridges: { via: string; count: number }[];
  rules: { ruleId: string; title: string; count: number }[];
}

export type Quality = "best" | "ok" | "wrong";
export interface ScenarioListItem {
  id: string;
  titleEn: string;
  emoji: string;
  context: string;
  langs: Target[];
  theme: string;
  cefr: string;
  npcRoleEn: string;
  nodeCount: number;
  conceptCount?: number;
  lastRun: { outcome: string; finishedAt: string; score: number } | null;
}
export interface ScenarioChoice {
  text: Partial<Record<Lang, string>>;
  en: string;
  next: string;
  quality: Quality;
  feedbackEn: string;
}
export interface ScenarioNode {
  id: string;
  speaker: "npc" | "narrator" | "you";
  text: Partial<Record<Lang, string>>;
  en: string;
  choices?: ScenarioChoice[];
  outcome?: "success" | "partial" | "fail";
  endingEn?: string;
}
export interface Scenario {
  id: string;
  titleEn: string;
  emoji: string;
  context: string;
  langs: Target[];
  theme: string;
  cefr: string;
  npcRoleEn: string;
  npcVoice: string;
  settingEn: string;
  goalEn: string;
  cultureNoteEn: string;
  keyPhrases: { text: Partial<Record<Lang, string>>; en: string }[];
  start: string;
  nodes: ScenarioNode[];
  /** v1.1 */
  conceptIds?: string[];
  outcomeEn?: Partial<Record<"success" | "partial" | "fail", string>>;
}
export interface ScenarioRunBody {
  lang: Target;
  path: string[];
  qualities: Quality[];
  outcome: "success" | "partial" | "fail";
}

export interface AudioResult {
  url: string | null;
  text: string;
  lang: Lang;
  cached: boolean;
  reason: null | "budget" | "quota" | "disabled" | "error" | "not_cached";
}

export interface ParallelForm extends FormLite {
  ipa: string | null;
  vocalized: string | null;
}
export interface ParallelRow {
  id: string;
  theme: string;
  subtheme: string;
  pos: string;
  emoji: string | null;
  glossEn: string;
  forms: Record<Lang, ParallelForm>;
  links: { a: Lang; b: Lang; type: LinkType }[];
  falseFriendLangs: Target[];
  arabicLoan: boolean;
  targetsDiverge: boolean;
}
export type ParallelContrast = "all" | "diverge" | "false_friend" | "arabic_loan";
export interface ParallelList {
  items: ParallelRow[];
  total: number;
}

export interface FlagBody {
  targetType: "concept" | "example" | "scenario" | "false_friend" | "rule" | "general";
  targetId: string;
  message: string;
}
