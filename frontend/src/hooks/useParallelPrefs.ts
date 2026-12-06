import { useSyncExternalStore } from "react";
import type { Lang } from "@/api/types";
import { DISPLAY_ORDER, resolveAnchor, sortLangs } from "@/lib/parallel";

export interface ParallelPrefs {
  langs: Lang[];
  anchor: Lang | null;
  /** Concept page: current layout or the six-language matrix. */
  view: "layout" | "parallel";
}

const KEY = "pont-parallel";
const DEFAULT: ParallelPrefs = { langs: DISPLAY_ORDER, anchor: null, view: "layout" };

function load(): ParallelPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<ParallelPrefs> | null;
    if (!raw) return DEFAULT;
    const langs = sortLangs((raw.langs ?? []).filter((l): l is Lang => DISPLAY_ORDER.includes(l)));
    return {
      langs: langs.length >= 2 ? langs : DEFAULT.langs,
      anchor: raw.anchor && DISPLAY_ORDER.includes(raw.anchor) ? raw.anchor : null,
      view: raw.view === "parallel" ? "parallel" : "layout",
    };
  } catch {
    return DEFAULT;
  }
}

let current = load();
const subs = new Set<() => void>();
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f));
const snapshot = () => current;

function set(p: Partial<ParallelPrefs>) {
  current = { ...current, ...p };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* private mode: keep in memory */
  }
  subs.forEach((f) => f());
}

/** Selected languages, comparison anchor and concept-page view, persisted in localStorage and shared across routes. */
export function useParallelPrefs() {
  const p = useSyncExternalStore(subscribe, snapshot, snapshot);
  return {
    ...p,
    anchor: resolveAnchor(p.langs, p.anchor),
    setLangs: (langs: Lang[]) => set({ langs: sortLangs(langs) }),
    setAnchor: (anchor: Lang) => set({ anchor }),
    setView: (view: ParallelPrefs["view"]) => set({ view }),
  };
}
