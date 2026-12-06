import type { ScenarioListItem } from "@/api/types";

const ORDER = { spain: ["spain", "barcelona", "italy"], italy: ["italy", "spain", "barcelona"] } as const;

/** Phase-aware scenario context order: Madrid, Barcelona, Italy (Italy phase: Italy first). */
export function contextOrder(phase: "spain" | "italy"): readonly string[] {
  return ORDER[phase];
}

export function orderScenarios(items: ScenarioListItem[], phase: "spain" | "italy"): ScenarioListItem[] {
  const o = contextOrder(phase);
  const rank = (c: string) => {
    const i = o.indexOf(c);
    return i < 0 ? o.length : i;
  };
  return items.map((s, i) => ({ s, i })).sort((a, b) => rank(a.s.context) - rank(b.s.context) || a.i - b.i).map((x) => x.s);
}

/** The next scenario the user has not run yet, preferring the given scenario's context. */
export function nextScenario(items: ScenarioListItem[], phase: "spain" | "italy", afterId?: string): ScenarioListItem | undefined {
  const ordered = orderScenarios(items, phase);
  const cur = afterId ? ordered.find((s) => s.id === afterId) : undefined;
  const fresh = ordered.filter((s) => !s.lastRun && s.id !== afterId);
  return fresh.find((s) => cur && s.context === cur.context) ?? fresh[0];
}
