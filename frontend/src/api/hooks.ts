import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  AudioResult,
  CheckResult,
  ConceptDetail,
  ConceptList,
  ConceptSummary,
  ContrastItem,
  DecoderItem,
  DivergenceItem,
  FalseFriend,
  FlagBody,
  LoanItem,
  Meta,
  MinefieldItem,
  Pack,
  Progress,
  Queue,
  ReviewBody,
  ReviewResult,
  Rule,
  RuleDetail,
  Scenario,
  ScenarioListItem,
  ScenarioRunBody,
  SearchHit,
  Settings,
  SpotItem,
  SrsStats,
  SrsSummary,
  Target,
  ThemeSummary,
  Verdict,
} from "./types";

export const qk = {
  meta: ["meta"] as const,
  theme: (id: string) => ["theme", id] as const,
  pack: (id: string) => ["pack", id] as const,
  concepts: (p: object) => ["concepts", p] as const,
  concept: (id: string) => ["concept", id] as const,
  search: (q: string) => ["search", q] as const,
  rules: ["rules"] as const,
  rule: (id: string) => ["rule", id] as const,
  falseFriends: (lang?: string) => ["false-friends", lang ?? "all"] as const,
  loans: ["loans"] as const,
  divergences: (t?: string) => ["divergences", t ?? "all"] as const,
  triage: (lang: Target) => ["triage", lang] as const,
  queue: (lang?: Target) => ["queue", lang ?? "all"] as const,
  stats: ["srs-stats"] as const,
  progress: ["progress"] as const,
  scenarios: ["scenarios"] as const,
  scenario: (id: string) => ["scenario", id] as const,
  settings: ["settings"] as const,
  audio: (ref: string, gen: boolean) => ["audio", ref, gen] as const,
};

const stale = { staleTime: 5 * 60_000 };

export const useMeta = () => useQuery({ queryKey: qk.meta, queryFn: () => api.get<Meta>("/meta"), ...stale });

export const useTheme = (id: string) =>
  useQuery({
    queryKey: qk.theme(id),
    queryFn: () => api.get<{ theme: ThemeSummary; concepts: ConceptSummary[] }>(`/themes/${id}`),
  });

export const usePack = (id: string) =>
  useQuery({
    queryKey: qk.pack(id),
    queryFn: () => api.get<{ pack: Pack; concepts: ConceptSummary[] }>(`/packs/${id}`),
  });

export interface ConceptsParams {
  theme?: string;
  subtheme?: string;
  pack?: string;
  cefr?: string;
  label?: string;
  lang?: Target;
  limit?: number;
  offset?: number;
}
export const useConcepts = (p: ConceptsParams, enabled = true) =>
  useQuery({
    queryKey: qk.concepts(p),
    queryFn: () => api.get<ConceptList>("/concepts", { ...p }),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useConcept = (id: string | undefined) =>
  useQuery({
    queryKey: qk.concept(id ?? ""),
    queryFn: () => api.get<ConceptDetail>(`/concepts/${id}`),
    enabled: !!id,
    ...stale,
  });

export const useSearch = (q: string) =>
  useQuery({
    queryKey: qk.search(q),
    queryFn: () => api.get<{ items: SearchHit[] }>("/search", { q, limit: 12 }),
    enabled: q.trim().length > 0,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

export const useRules = () =>
  useQuery({ queryKey: qk.rules, queryFn: () => api.get<{ items: Rule[] }>("/rules"), ...stale });
export const useRule = (id: string) =>
  useQuery({ queryKey: qk.rule(id), queryFn: () => api.get<RuleDetail>(`/rules/${id}`), ...stale });
export const useFalseFriends = (lang?: Target) =>
  useQuery({
    queryKey: qk.falseFriends(lang),
    queryFn: () => api.get<{ items: FalseFriend[] }>("/false-friends", { lang }),
    ...stale,
  });
export const useLoans = () =>
  useQuery({ queryKey: qk.loans, queryFn: () => api.get<{ items: LoanItem[] }>("/loans"), ...stale });
export const useDivergences = (theme?: string) =>
  useQuery({
    queryKey: qk.divergences(theme),
    queryFn: () => api.get<{ items: DivergenceItem[] }>("/divergences", { theme }),
    ...stale,
  });

export const useTriageNext = (lang: Target, limit = 30) =>
  useQuery({
    queryKey: qk.triage(lang),
    queryFn: () => api.get<{ items: ConceptSummary[]; remaining: number }>("/triage/next", { lang, limit }),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

/** Optimistic: the card leaves the stack immediately; rolled back on error. */
export function useTriage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { conceptId: string; lang: Target; verdict: Verdict }) =>
      api.post<{ ok: true }>("/triage", v),
    onMutate: async (v) => {
      const key = qk.triage(v.lang);
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<{ items: ConceptSummary[]; remaining: number }>(key);
      if (prev)
        qc.setQueryData(key, {
          items: prev.items.filter((c) => c.id !== v.conceptId),
          remaining: Math.max(0, prev.remaining - 1),
        });
      return { prev, key };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.key, ctx.prev);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["srs-stats"] });
      void qc.invalidateQueries({ queryKey: ["progress"] });
    },
  });
}

export const useQueue = (lang?: Target, limit = 50) =>
  useQuery({
    queryKey: qk.queue(lang),
    queryFn: () => api.get<Queue>("/srs/queue", { lang, limit }),
    staleTime: 0,
    refetchOnWindowFocus: false,
  });

/** Cheap queue peek: how many cards are due / new-available right now. */
export const useQueueCounts = (lang?: Target) =>
  useQuery({
    queryKey: ["queue", "counts", lang ?? "all"],
    queryFn: async () => {
      const q = await api.get<Queue>("/srs/queue", { lang, limit: 1 });
      return { dueCount: q.dueCount, newCount: q.newCount };
    },
    staleTime: 0,
  });


export const useCheckAnswer = () =>
  useMutation({ mutationFn: (v: { cardId: number; answer: string }) => api.post<CheckResult>("/srs/check", v) });

/** Optimistic: the reviewed card is dropped from the cached queue and counters tick down. */
export function useReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: ReviewBody) => api.post<ReviewResult>("/srs/review", v),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: ["queue"] });
      const snaps = qc.getQueriesData<Queue>({ queryKey: ["queue"] });
      for (const [key, data] of snaps) {
        if (!data) continue;
        const gone = data.items.find((i) => i.cardId === v.cardId);
        qc.setQueryData<Queue>(key, {
          items: data.items.filter((i) => i.cardId !== v.cardId),
          dueCount: gone && gone.state !== "new" ? Math.max(0, data.dueCount - 1) : data.dueCount,
          newCount: gone && gone.state === "new" ? Math.max(0, data.newCount - 1) : data.newCount,
        });
      }
      return { snaps };
    },
    onError: (_e, _v, ctx) => {
      ctx?.snaps.forEach(([key, data]) => qc.setQueryData(key, data));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: qk.stats });
      void qc.invalidateQueries({ queryKey: qk.progress });
    },
  });
}

export const useCreateCards = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { conceptIds: string[]; lang: Target }) => api.post<{ created: number }>("/srs/cards", v),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["queue"] });
      void qc.invalidateQueries({ queryKey: qk.stats });
    },
  });
};

/** Add the 10 highest-frequency First-72-hours concepts as cards. */
export function useStartFirst72() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (lang: Target) => {
      const { concepts } = await api.get<{ pack: Pack; concepts: ConceptSummary[] }>("/packs/first_72h");
      const ids = [...concepts].sort((a, b) => b.freq - a.freq).slice(0, 10).map((c) => c.id);
      return api.post<{ created: number }>("/srs/cards", { conceptIds: ids, lang });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["queue"] });
      void qc.invalidateQueries({ queryKey: qk.stats });
      void qc.invalidateQueries({ queryKey: qk.progress });
    },
  });
}

export const useSrsStats = () =>
  useQuery({ queryKey: qk.stats, queryFn: () => api.get<SrsStats>("/srs/stats"), staleTime: 30_000 });
export const useProgress = () =>
  useQuery({ queryKey: qk.progress, queryFn: () => api.get<Progress>("/progress"), staleTime: 30_000 });

export const useDecoder = (lang: Target, n = 10) =>
  useQuery({
    queryKey: ["decoder", lang, n],
    queryFn: () => api.get<{ items: DecoderItem[] }>("/drills/decoder", { lang, n }),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
export const useMinefield = (lang: Target, n = 10) =>
  useQuery({
    queryKey: ["minefield", lang, n],
    queryFn: () => api.get<{ items: MinefieldItem[] }>("/drills/minefield", { lang, n }),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
export const useSpot = (n = 10) =>
  useQuery({
    queryKey: ["spot", n],
    queryFn: () => api.get<{ items: SpotItem[] }>("/drills/spot", { n }),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

export const useScenarios = () =>
  useQuery({
    queryKey: qk.scenarios,
    queryFn: () => api.get<{ items: ScenarioListItem[] }>("/scenarios"),
    ...stale,
  });
export const useScenario = (id: string) =>
  useQuery({ queryKey: qk.scenario(id), queryFn: () => api.get<Scenario>(`/scenarios/${id}`), ...stale });
export const useScenarioRun = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: ScenarioRunBody) => api.post<{ id: number; score: number }>(`/scenarios/${id}/runs`, b),
    onSuccess: () => void qc.invalidateQueries({ queryKey: qk.scenarios }),
  });
};

export const useSettingsQuery = () =>
  useQuery({ queryKey: qk.settings, queryFn: () => api.get<Settings>("/settings"), staleTime: Infinity });

/** Optimistic settings write. */
export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Settings>) => api.put<Settings>("/settings", patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: qk.settings });
      const prev = qc.getQueryData<Settings>(qk.settings);
      if (prev) qc.setQueryData<Settings>(qk.settings, { ...prev, ...patch });
      return { prev };
    },
    onError: (_e, _p, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.settings, ctx.prev);
    },
    onSuccess: (s) => qc.setQueryData(qk.settings, s),
  });
}

export const useFlag = () => useMutation({ mutationFn: (b: FlagBody) => api.post<{ id: number }>("/flags", b) });

export const fetchAudio = (ref: string, generate: boolean) =>
  api.get<AudioResult>("/audio", { ref, generate });

export const useContrast = (lang: Target, n = 10) =>
  useQuery({
    queryKey: ["contrast", lang, n],
    queryFn: () => api.get<{ unlocked: boolean; items: ContrastItem[] }>("/drills/contrast", { lang, n }),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

export const useConceptScenarios = (id: string | undefined) =>
  useQuery({
    queryKey: ["concept-scenarios", id],
    queryFn: () => api.get<{ items: { id: string; titleEn: string; emoji: string; context: string; cefr: string }[] }>(`/concepts/${id}/scenarios`),
    enabled: !!id,
    ...stale,
  });

export const useSrsSummary = (since: string | undefined, lang: Target) =>
  useQuery({
    queryKey: ["srs-summary", since, lang],
    queryFn: () => api.get<SrsSummary>("/srs/summary", { since, lang }),
    enabled: !!since,
  });
