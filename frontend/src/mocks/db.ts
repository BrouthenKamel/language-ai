import type {
  ConceptDetail, ConceptSummary, Example, Form, Lang, Rule, RuleDetail, Scenario, ScenarioListItem, Settings, Target,
  ThemeSummary, Transfer, Pack, QueueItem, CardKind, CardState, Progress, SrsStats,
} from "@/api/types";
import { ALL_LANGS, TARGETS } from "@/api/types";
import { CONCEPTS, FALSE_FRIENDS, PACKS, RULES, THEMES, type ConceptSeed, type FSeed } from "./seed";
import cafe from "./scenario_cafe.json";

const camel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
function camelize(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(camelize);
  if (v && typeof v === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) o[/^[a-z]{2}$/.test(k) ? k : camel(k)] = camelize(x);
    return o;
  }
  return v;
}
export const SCENARIOS: Scenario[] = [camelize(cafe) as Scenario];

const form = (s: FSeed): Form => ({
  lemma: s.l, gender: s.g ?? null, article: s.a ?? null, plural: s.p ?? null, ipa: s.ipa ?? null,
  register: "neutral", alt: s.alt ?? [], vocalized: s.v ?? null, note: null,
});

const label = (n: number) => (n >= 75 ? "free" : n >= 45 ? "bridge" : "new") as Transfer["label"];

function buildDetail(c: ConceptSeed): ConceptDetail {
  const [theme] = c.id.split(".") as [string];
  const forms = Object.fromEntries(ALL_LANGS.map((l) => [l, form(c.forms[l])])) as Record<Lang, Form>;
  const transfer = Object.fromEntries(
    TARGETS.map((t) => {
      const o = c.tr?.[t];
      const score = o?.score ?? 50;
      const r: Transfer = {
        score,
        label: o?.label ?? label(score),
        via: o?.via ?? null,
        viaWord: o?.viaWord ?? (o?.via ? c.forms[o.via].l : null),
        ruleId: o?.rule ? `rule.${o.rule}` : null,
      };
      return [t, r];
    }),
  ) as Record<Target, Transfer>;
  const examples: Example[] = c.ex.map((x, i) => {
    const highlight: Example["highlight"] = {};
    const text = {} as Record<Lang, string>;
    for (const l of ALL_LANGS) {
      const raw = x.t[l];
      const s = raw.indexOf("[");
      const e = raw.indexOf("]");
      const clean = raw.replace("[", "").replace("]", "");
      text[l] = clean;
      if (s >= 0 && e > s && (l === "es" || l === "ca" || l === "it")) highlight[l] = { start: s, end: e - 1 };
    }
    return { id: `${c.id}#${i}`, register: x.r, text, highlight };
  });
  const ids = CONCEPTS.filter((k) => k.sub === c.sub && k.id.startsWith(theme)).map((k) => k.id);
  const idx = ids.indexOf(c.id);
  const emptyStudy = { es: null, ca: null, it: null } as ConceptDetail["study"];
  return {
    id: c.id, theme, subtheme: c.sub, pos: c.pos ?? "noun", cefr: c.cefr, freq: c.freq, emoji: c.emoji,
    glossEn: c.gloss, packs: c.packs ?? [], forms, transfer, study: emptyStudy,
    triaged: { es: null, ca: null, it: null }, note: c.note ?? null,
    etymology: (c.etym ?? []).map((e) => ({
      langs: e.langs, sourceLang: e.src, form: e.form, formNative: e.native ?? null, gloss: e.gloss ?? null,
      note: e.note ?? null, confidence: e.conf ?? "high",
    })),
    links: (c.links ?? []).map((l) => ({ ...l, note: l.note ?? null })),
    examples,
    ruleMatches: (c.rules ?? []).map((rid) => {
      const r = RULES.find((x) => x.id === rid)!;
      return { ruleId: r.id, title: r.title, fromLang: r.from, toLang: r.to, source: c.forms[r.from].l, target: c.forms[r.to].l };
    }),
    falseFriends: (c.ff ?? []).map((id) => FALSE_FRIENDS.find((f) => f.id === id)!).filter(Boolean),
    siblings: { prev: ids[idx - 1] ?? null, next: ids[idx + 1] ?? null },
  };
}

const details = new Map<string, ConceptDetail>(CONCEPTS.map((c) => [c.id, buildDetail(c)]));

// ---- mutable state
export const state = {
  settings: {
    focusLang: "es", phase: "spain", visibleTargets: ["es", "ca", "it"], knownOrder: ["fr", "en", "ar"],
    registerDefault: "formal", dailyNewLimit: 15, theme: "system", autoplayAudio: true, showIpa: true,
    showArabicVocalized: true, premiumAudioForSentences: false,
  } as Settings,
  tts: { provider: "elevenlabs" as const, monthlyBudget: 15000, usedThisMonth: 4210 },
  cards: [] as { id: number; conceptId: string; lang: Target; kind: CardKind; state: CardState; due: string }[],
  triaged: new Map<string, "known" | "learn">(),
  runs: new Map<string, { outcome: string; finishedAt: string; score: number }>(),
  nextCard: 1,
  reviewsToday: 3,
};

const key = (id: string, l: Target) => `${id}:${l}`;
const KINDS: CardKind[] = ["recognize", "produce", "listen"];
export function addCards(conceptId: string, lang: Target, st: CardState = "new", due = new Date().toISOString()): number {
  let n = 0;
  for (const kind of KINDS) {
    if (state.cards.some((c) => c.conceptId === conceptId && c.lang === lang && c.kind === kind)) continue;
    state.cards.push({ id: state.nextCard++, conceptId, lang, kind, state: st, due });
    n++;
  }
  return n;
}
// seed: a few learning/due cards in es + known triage
{
  const past = new Date(Date.now() - 3600_000).toISOString();
  ["home.key", "home.rent", "food.milk", "admin.appointment", "food.fork"].forEach((id) => {
    state.triaged.set(key(id, "es"), "learn");
    addCards(id, "es", "learning", past);
  });
  ["food.bread", "admin.passport", "admin.form"].forEach((id) => state.triaged.set(key(id, "es"), "known"));
  state.triaged.set(key("food.oil", "es"), "learn");
  addCards("food.oil", "es", "new");
}

export function summarize(d: ConceptDetail): ConceptSummary {
  const forms = Object.fromEntries(
    ALL_LANGS.map((l) => [l, { lemma: d.forms[l].lemma, gender: d.forms[l].gender, article: d.forms[l].article }]),
  ) as ConceptSummary["forms"];
  const study = { es: null, ca: null, it: null } as ConceptSummary["study"];
  const triaged = { es: null, ca: null, it: null } as ConceptSummary["triaged"];
  for (const t of TARGETS) {
    const cs = state.cards.filter((c) => c.conceptId === d.id && c.lang === t);
    const first = cs[0];
    if (first) study[t] = { state: first.state, due: first.due };
    triaged[t] = state.triaged.get(key(d.id, t)) ?? null;
  }
  const { forms: _f, note: _n, etymology: _e, links: _l, examples: _x, ruleMatches: _r, falseFriends: _ff, siblings: _s, ...rest } = d;
  void [_f, _n, _e, _l, _x, _r, _ff, _s];
  return { ...rest, forms, study, triaged };
}
export const allSummaries = () => [...details.values()].map(summarize);
export const getDetail = (id: string): ConceptDetail | undefined => {
  const d = details.get(id);
  if (!d) return undefined;
  const s = summarize(d);
  return { ...d, study: s.study, triaged: s.triaged };
};

export function themeSummary(id: string): ThemeSummary | undefined {
  const t = THEMES.find((x) => x.id === id);
  if (!t) return undefined;
  const cs = allSummaries().filter((c) => c.theme === id);
  const progress = Object.fromEntries(
    TARGETS.map((l) => [
      l,
      {
        studied: cs.filter((c) => c.study[l]).length,
        known: cs.filter((c) => c.triaged[l] === "known").length,
        mature: 0,
      },
    ]),
  ) as ThemeSummary["progress"];
  return {
    id: t.id, order: t.order, emoji: t.emoji, title: t.title, descriptionEn: t.desc,
    subthemes: t.subs.map(([sid, title]) => ({ id: sid, title, count: cs.filter((c) => c.subtheme === sid).length })),
    conceptCount: cs.length, progress,
  };
}
export const packs = (): Pack[] =>
  PACKS.map((p) => ({ ...p, conceptCount: allSummaries().filter((c) => c.packs.includes(p.id)).length }));

export const rules = (): Rule[] =>
  RULES.map((r) => ({
    id: r.id, title: r.title, fromLang: r.from, toLang: r.to, category: r.cat, reliability: r.rel,
    explanationMd: r.md, examples: r.ex.map((e) => ({ source: e.s, target: e.t, glossEn: e.g, exception: !!e.x })),
    coverage: r.cov,
  }));
export const ruleDetail = (id: string): RuleDetail | undefined => {
  const r = rules().find((x) => x.id === id);
  if (!r) return undefined;
  return { ...r, concepts: CONCEPTS.filter((c) => c.rules?.includes(id)).map((c) => summarize(details.get(c.id)!)) };
};

export const scenarioList = (): ScenarioListItem[] =>
  SCENARIOS.map((s) => ({
    id: s.id, titleEn: s.titleEn, emoji: s.emoji, context: s.context, langs: s.langs, theme: s.theme, cefr: s.cefr,
    npcRoleEn: s.npcRoleEn, nodeCount: s.nodes.length, lastRun: state.runs.get(s.id) ?? null,
  }));

export function queue(lang?: Target, limit = 50) {
  const now = Date.now();
  const cards = state.cards.filter((c) => !lang || c.lang === lang);
  const due = cards.filter((c) => c.state !== "new" && new Date(c.due).getTime() <= now);
  const fresh = cards.filter((c) => c.state === "new").slice(0, state.settings.dailyNewLimit);
  const pool = [...due, ...fresh];
  // interleave so same concept never repeats back to back
  const out: typeof pool = [];
  const rest = [...pool];
  while (rest.length && out.length < limit) {
    const i = rest.findIndex((c) => c.conceptId !== out[out.length - 1]?.conceptId);
    out.push(...rest.splice(i < 0 ? 0 : i, 1));
  }
  const items: QueueItem[] = out.map((c) => ({
    cardId: c.id, kind: c.kind, lang: c.lang, state: c.state, concept: getDetail(c.conceptId)!,
  }));
  return { items, dueCount: due.length, newCount: fresh.length };
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function search(q: string, limit: number) {
  const n = fold(q.trim());
  const hits: { rank: number; conceptId: string; lang: Lang; matched: string; glossEn: string; emoji: string | null; theme: string }[] = [];
  for (const d of details.values()) {
    const cands: [Lang, string][] = ALL_LANGS.flatMap((l) => [[l, d.forms[l].lemma] as [Lang, string], ...d.forms[l].alt.map((a) => [l, a] as [Lang, string])]);
    cands.push(["en", d.glossEn]);
    let best: { rank: number; lang: Lang; m: string } | null = null;
    for (const [l, w] of cands) {
      const f = fold(w);
      const rank = f.startsWith(n) ? 0 : f.includes(n) ? 1 : 9;
      if (rank < 9 && (!best || rank < best.rank)) best = { rank, lang: l, m: w };
    }
    if (best) hits.push({ rank: best.rank, conceptId: d.id, lang: best.lang, matched: best.m, glossEn: d.glossEn, emoji: d.emoji, theme: d.theme });
  }
  return hits.sort((a, b) => a.rank - b.rank).slice(0, limit).map(({ rank: _r, ...h }) => (void _r, h));
}

export function stats(): SrsStats {
  const today = new Date();
  const day = (o: number) => new Date(today.getTime() + o * 86400000).toISOString().slice(0, 10);
  const q = queue(state.settings.focusLang);
  const heat = Array.from({ length: 120 }, (_, i) => ({
    date: day(i - 119),
    count: i > 90 ? 0 : ((i * 7919) % 11 > 4 ? ((i * 31) % 23) + 2 : 0),
  }));
  return {
    dueToday: q.dueCount, newToday: q.newCount, reviewsToday: state.reviewsToday, streakDays: 6, retention30d: 0.87,
    byLang: {
      es: { total: 18, new: 3, learning: 9, review: 4, mature: 2 },
      ca: { total: 0, new: 0, learning: 0, review: 0, mature: 0 },
      it: { total: 0, new: 0, learning: 0, review: 0, mature: 0 },
    },
    heatmap: heat,
    forecast: Array.from({ length: 14 }, (_, i) => ({ date: day(i), due: [q.dueCount, 4, 7, 3, 9, 2, 5, 6, 1, 8, 4, 3, 6, 2][i]! })),
  };
}

export function progress(): Progress {
  const all = allSummaries();
  return {
    byLang: Object.fromEntries(
      TARGETS.map((t) => [t, {
        freeWordsPct: Math.round((100 * all.filter((c) => c.transfer[t].label === "free").length) / all.length),
        knownCount: all.filter((c) => c.triaged[t] === "known").length,
        studiedCount: all.filter((c) => c.study[t]).length,
        matureCount: t === "es" ? 2 : 0,
      }]),
    ) as Progress["byLang"],
    interference: [
      { expectedLang: "es", givenLang: "it", conceptId: "food.oil", expected: "aceite", given: "olio", count: 4 },
      { expectedLang: "ca", givenLang: "es", conceptId: "home.key", expected: "clau", given: "llave", count: 2 },
    ],
    byTheme: THEMES.map((t) => ({ themeId: t.id, studiedPct: { es: t.id === "food" ? 40 : 15, ca: 0, it: 0 } })),
  };
}
export { THEMES, FALSE_FRIENDS };
