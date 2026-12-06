import { http, HttpResponse, delay } from "msw";
import type { CheckResult, ConceptSummary, Lang, ParallelRow, Target, Rating } from "@/api/types";
import { ALL_LANGS, TARGETS } from "@/api/types";
import {
  FALSE_FRIENDS, SCENARIOS, addCards, allSummaries, getDetail, packs, progress, queue, ruleDetail, rules, scenarioList,
  search, state, stats, summarize, themeSummary, THEMES,
} from "./db";

const B = "/api/v1";
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const j = (x: unknown) => HttpResponse.json(x as Record<string, unknown>);
const notFound = (what: string) => HttpResponse.json({ detail: `${what} not found` }, { status: 404 });
const lang = (u: URL, d: Target = state.settings.focusLang) => (u.searchParams.get("lang") as Target | null) ?? d;
const shuffle = <T,>(a: T[]): T[] => [...a].sort(() => Math.random() - 0.5);

function lev(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let k = 1; k <= b.length; k++) dp[0]![k] = k;
  for (let i = 1; i <= a.length; i++)
    for (let k = 1; k <= b.length; k++)
      dp[i]![k] = Math.min(dp[i - 1]![k]! + 1, dp[i]![k - 1]! + 1, dp[i - 1]![k - 1]! + (a[i - 1] === b[k - 1] ? 0 : 1));
  return dp[a.length]![b.length]!;
}

function check(cardId: number, answer: string): CheckResult | null {
  const card = state.cards.find((c) => c.id === cardId);
  const d = card && getDetail(card.conceptId);
  if (!card || !d) return null;
  const f = d.forms[card.lang];
  const accepted = [f.lemma, ...f.alt];
  const withArt = accepted.flatMap((w) => (f.article ? [w, `${f.article}${f.article.endsWith("'") ? "" : " "}${w}`] : [w]));
  const a = answer.trim().toLowerCase();
  const strict = withArt.map((w) => w.toLowerCase());
  const base = { expected: f.lemma, accepted: withArt, sibling: null };
  if (strict.includes(a)) return { ...base, verdict: "exact", suggestedRating: 3 };
  const af = fold(a);
  if (withArt.map(fold).includes(af)) return { ...base, verdict: "accent", suggestedRating: 3 };
  for (const t of TARGETS) {
    if (t === card.lang) continue;
    const sf = d.forms[t];
    if ([sf.lemma, ...sf.alt].map(fold).includes(af.replace(/^(el|la|il|lo|l'|gli|le|els|les) ?/, "")))
      return { ...base, verdict: "sibling", sibling: { lang: t, form: sf.lemma }, suggestedRating: 1 };
  }
  const lim = f.lemma.length <= 5 ? 1 : 2;
  if (accepted.some((w) => lev(fold(w), af) <= lim)) return { ...base, verdict: "close", suggestedRating: 2 };
  return { ...base, verdict: "wrong", suggestedRating: 1 };
}

/** Mock-only: localStorage "pont-mock-firstrun"="1" makes the mock look like a brand-new account (used by `pnpm walkthrough`). */
const firstRun = () => {
  try { return globalThis.localStorage?.getItem("pont-mock-firstrun") === "1"; } catch { return false; }
};

export const handlers = [
  http.get(`${B}/health`, () => j({ status: "ok", db: true, content: { concepts: allSummaries().length, scenarios: SCENARIOS.length } })),
  http.get(`${B}/meta`, () =>
    j({
      themes: THEMES.map((t) => themeSummary(t.id)),
      packs: packs(),
      counts: { concepts: allSummaries().length, examples: 22, scenarios: SCENARIOS.length, rules: rules().length, falseFriends: FALSE_FRIENDS.length },
      tts: state.tts,
    }),
  ),
  http.get(`${B}/themes/:id`, ({ params }) => {
    const theme = themeSummary(String(params.id));
    if (!theme) return notFound("theme");
    return j({ theme, concepts: allSummaries().filter((c) => c.theme === theme.id) });
  }),
  http.get(`${B}/packs/:id`, ({ params }) => {
    const pack = packs().find((p) => p.id === params.id);
    if (!pack) return notFound("pack");
    return j({ pack, concepts: allSummaries().filter((c) => c.packs.includes(pack.id)) });
  }),
  http.get(`${B}/concepts`, ({ request }) => {
    const u = new URL(request.url);
    const g = (k: string) => u.searchParams.get(k);
    const l = lang(u);
    let items: ConceptSummary[] = allSummaries();
    if (g("theme")) items = items.filter((c) => c.theme === g("theme"));
    if (g("subtheme")) items = items.filter((c) => c.subtheme === g("subtheme"));
    if (g("pack")) items = items.filter((c) => c.packs.includes(g("pack")!));
    if (g("cefr")) items = items.filter((c) => c.cefr === g("cefr"));
    if (g("label")) items = items.filter((c) => c.transfer[l].label === g("label"));
    const off = Number(g("offset") ?? 0);
    const lim = Number(g("limit") ?? 50);
    return j({ items: items.slice(off, off + lim), total: items.length });
  }),
  http.get(`${B}/parallel`, ({ request }) => {
    const u = new URL(request.url);
    const g = (k: string) => u.searchParams.get(k);
    const contrast = g("contrast") ?? "all";
    const q = fold(g("q") ?? "");
    const rows: ParallelRow[] = allSummaries()
      .filter((s) => (!g("theme") || s.theme === g("theme")) && (!g("subtheme") || s.subtheme === g("subtheme")))
      .map((s) => getDetail(s.id)!)
      .filter((d) => !q || fold(d.glossEn).includes(q) || ALL_LANGS.some((l) => fold(d.forms[l].lemma).includes(q)))
      .map((d) => {
        const ff = new Set<Target>(d.falseFriends.map((f) => f.lang));
        d.links.filter((l) => l.type === "false_friend").forEach((l) => [l.a, l.b].forEach((x) => TARGETS.includes(x as Target) && ff.add(x as Target)));
        return {
          id: d.id, theme: d.theme, subtheme: d.subtheme, pos: d.pos, emoji: d.emoji, glossEn: d.glossEn,
          forms: Object.fromEntries(ALL_LANGS.map((l) => { const f = d.forms[l]; return [l, { lemma: f.lemma, gender: f.gender, article: f.article, ipa: f.ipa, vocalized: f.vocalized }]; })) as ParallelRow["forms"],
          links: d.links.map((l) => ({ a: l.a, b: l.b, type: l.type })),
          falseFriendLangs: [...ff],
          arabicLoan: d.etymology.some((e) => e.sourceLang === "ar" && e.confidence !== "low") || d.links.some((l) => l.type === "loan" && (l.a === "ar" || l.b === "ar")),
          targetsDiverge: new Set(TARGETS.map((t) => fold(d.forms[t].lemma))).size > 1,
        };
      })
      .filter((r) => contrast === "all" || (contrast === "diverge" && r.targetsDiverge) || (contrast === "false_friend" && r.falseFriendLangs.length > 0) || (contrast === "arabic_loan" && r.arabicLoan));
    const off = Number(g("offset") ?? 0);
    const lim = Number(g("limit") ?? 100);
    return j({ items: rows.slice(off, off + lim), total: rows.length });
  }),
  http.get(`${B}/concepts/:id`, async ({ params }) => {
    await delay(120);
    const d = getDetail(String(params.id));
    return d ? j(d) : notFound("concept");
  }),
  http.get(`${B}/search`, ({ request }) => {
    const u = new URL(request.url);
    return j({ items: search(u.searchParams.get("q") ?? "", Number(u.searchParams.get("limit") ?? 20)) });
  }),
  http.get(`${B}/rules`, () => j({ items: rules() })),
  http.get(`${B}/rules/:id`, ({ params }) => {
    const r = ruleDetail(String(params.id));
    return r ? j(r) : notFound("rule");
  }),
  http.get(`${B}/false-friends`, ({ request }) => {
    const l = new URL(request.url).searchParams.get("lang");
    return j({ items: FALSE_FRIENDS.filter((f) => !l || f.lang === l) });
  }),
  http.get(`${B}/loans`, () =>
    j({
      items: allSummaries()
        .map((s) => ({ s, d: getDetail(s.id)! }))
        .filter(({ d }) => d.etymology.some((e) => e.sourceLang === "ar" && e.confidence !== "low"))
        .map(({ s, d }) => ({ concept: s, etymology: d.etymology.find((e) => e.sourceLang === "ar")! })),
    }),
  ),
  http.get(`${B}/divergences`, () =>
    j({
      items: allSummaries()
        .map((s) => ({ s, d: getDetail(s.id)! }))
        .filter(({ d }) => d.links.some((l) => l.type === "divergent"))
        .map(({ s, d }) => ({ concept: s, note: d.links.find((l) => l.type === "divergent")?.note ?? null })),
    }),
  ),
  http.get(`${B}/triage/next`, ({ request }) => {
    const u = new URL(request.url);
    const l = lang(u);
    const items = allSummaries()
      .filter((c) => !c.triaged[l] && !c.study[l])
      .sort((a, b) => b.freq - a.freq || b.transfer[l].score - a.transfer[l].score);
    return j({ items: items.slice(0, Number(u.searchParams.get("limit") ?? 30)), remaining: items.length });
  }),
  http.post(`${B}/triage`, async ({ request }) => {
    const b = (await request.json()) as { conceptId: string; lang: Target; verdict: "known" | "learn" };
    state.triaged.set(`${b.conceptId}:${b.lang}`, b.verdict);
    if (b.verdict === "learn") addCards(b.conceptId, b.lang);
    return j({ ok: true });
  }),
  http.post(`${B}/srs/cards`, async ({ request }) => {
    const b = (await request.json()) as { conceptIds: string[]; lang: Target };
    return j({ created: b.conceptIds.reduce((n, id) => n + addCards(id, b.lang), 0) });
  }),
  http.get(`${B}/srs/queue`, ({ request }) => {
    const u = new URL(request.url);
    const l = u.searchParams.get("lang") as Target | null;
    if (firstRun()) return j({ items: [], dueCount: 0, newCount: 0 });
    return j(queue(l ?? undefined, Number(u.searchParams.get("limit") ?? 50)));
  }),
  http.post(`${B}/srs/check`, async ({ request }) => {
    const b = (await request.json()) as { cardId: number; answer: string };
    const r = check(b.cardId, b.answer);
    return r ? j(r) : notFound("card");
  }),
  http.post(`${B}/srs/review`, async ({ request }) => {
    const b = (await request.json()) as { cardId: number; rating: Rating };
    const c = state.cards.find((x) => x.id === b.cardId);
    if (!c) return notFound("card");
    const days = b.rating === 1 ? 0 : b.rating === 2 ? 1 : b.rating === 3 ? 3 : 7;
    c.due = new Date(Date.now() + (days || 0.007) * 86400000).toISOString();
    c.state = b.rating === 1 ? "relearning" : "review";
    state.reviewsToday++;
    return j({ cardId: c.id, due: c.due, intervalDays: days, state: c.state });
  }),
  http.get(`${B}/srs/stats`, () => {
    const st = stats();
    return j(firstRun() ? { ...st, dueToday: 0, newToday: 0, reviewsToday: 0, streakDays: 0 } : st);
  }),
  http.get(`${B}/progress`, () => {
    const pr = progress();
    if (!firstRun()) return j(pr);
    return j({ ...pr, interference: [], byLang: Object.fromEntries(Object.entries(pr.byLang).map(([k, v]) => [k, { ...v, knownCount: 0, studiedCount: 0, matureCount: 0 }])) });
  }),
  http.get(`${B}/drills/decoder`, () => {
    const items = rules().flatMap((r) =>
      r.examples.filter((e) => !e.exception).map((e) => ({
        ruleId: r.id, ruleTitle: r.title, explanationMd: r.explanationMd, fromLang: r.fromLang as Lang, source: e.source,
        glossEn: e.glossEn, answer: e.target,
        options: shuffle([e.target, e.target.slice(0, -1) + "o", e.source, "casa"]),
      })),
    );
    return j({ items: shuffle(items).slice(0, 10) });
  }),
  http.get(`${B}/drills/minefield`, () =>
    j({ items: shuffle(FALSE_FRIENDS).map((f, i) => ({ falseFriend: f, isTrap: i % 5 !== 0, sentence: i % 5 !== 0 ? f.trapSentence : f.correctSentence })) }),
  ),
  http.get(`${B}/drills/spot`, () =>
    j({
      items: [
        { exampleId: "food.oil#0", conceptId: "food.oil", lang: "ca", text: "Em passes l'oli?", options: ["es", "ca", "it"], tell: "The article l' before a vowel and the final -i point to Catalan." },
        { exampleId: "food.oil#1", conceptId: "food.oil", lang: "it", text: "Cuciniamo tutto con l'olio d'oliva.", options: ["es", "ca", "it"], tell: "Final -o on olio and -iamo verbs are Italian." },
      ],
    }),
  ),
  http.get(`${B}/scenarios`, () => j({ items: scenarioList() })),
  http.get(`${B}/scenarios/:id`, ({ params }) => {
    const s = SCENARIOS.find((x) => x.id === params.id);
    return s ? j(s) : notFound("scenario");
  }),
  http.post(`${B}/scenarios/:id/runs`, async ({ request, params }) => {
    const b = (await request.json()) as { qualities: ("best" | "ok" | "wrong")[]; outcome: string };
    const score = Math.round((100 * b.qualities.reduce((s, q) => s + (q === "best" ? 1 : q === "ok" ? 0.6 : 0), 0)) / Math.max(1, b.qualities.length));
    state.runs.set(String(params.id), { outcome: b.outcome, finishedAt: new Date().toISOString(), score });
    return j({ id: 1, score });
  }),
  http.get(`${B}/audio`, ({ request }) => {
    const u = new URL(request.url);
    const ref = u.searchParams.get("ref") ?? "";
    const [kind, id, l] = ref.split(":");
    let text = id ?? "";
    let lg: Lang = (ALL_LANGS as string[]).includes(l ?? "") ? (l as Lang) : "es";
    if (kind === "c" && id) text = getDetail(id)?.forms[lg]?.lemma ?? text;
    if (kind === "x" && id) {
      const [cid, ix] = id.split("#");
      text = getDetail(cid ?? "")?.examples[Number(ix)]?.text[lg] ?? text;
    }
    if (!(["es", "ca", "it"] as string[]).includes(lg)) lg = (l as Lang) ?? "es";
    // mock mode has no ElevenLabs: serve a 0.1 s silent clip so the player path is exercised offline
    return j({ url: SILENT_WAV, text, lang: lg, cached: true, reason: null });
  }),
  http.get(`${B}/settings`, () => j(state.settings)),
  http.put(`${B}/settings`, async ({ request }) => {
    state.settings = { ...state.settings, ...((await request.json()) as object) };
    return j(state.settings);
  }),
  http.post(`${B}/flags`, () => j({ id: 1 })),
];
void summarize;
const SILENT_WAV =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
