import type { Rating, Target } from "@/api/types";

export interface Result {
  cardId: number; conceptId: string; word: string; rating: Rating; kind: string;
  interference?: { given: string; expected: string; lang: Target; focus: Target };
  isNew: boolean; via: string | null; rule: string | null;
}
const STORE = "pont.session";
export const clearSession = () => { try { sessionStorage.removeItem(STORE); } catch { /* ignore */ } };

export function loadSession(): { results: Result[]; startedAt: number } {
  try {
    const raw = sessionStorage.getItem(STORE);
    if (raw) {
      const j = JSON.parse(raw) as { day: string; results: Result[]; startedAt: number };
      if (j.day === new Date().toDateString()) return { results: j.results, startedAt: j.startedAt };
    }
  } catch { /* ignore */ }
  return { results: [], startedAt: Date.now() };
}
export function saveSession(results: Result[], startedAt: number) {
  try { sessionStorage.setItem(STORE, JSON.stringify({ day: new Date().toDateString(), results, startedAt })); } catch { /* ignore */ }
}

