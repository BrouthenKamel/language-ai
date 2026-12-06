import { useEffect, useRef } from "react";

export type HotkeyMap = Record<string, (e: KeyboardEvent) => void>;

function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

/**
 * Keyboard shortcuts. Keys: "mod+k", "?", "ArrowLeft", "1", "g t" (sequence, 900ms window).
 * Single keys are ignored while typing in a field; "mod+..." combos and `Escape` always fire.
 */
export function useHotkeys(map: HotkeyMap, enabled = true) {
  const ref = useRef(map);
  useEffect(() => {
    ref.current = map;
  });
  useEffect(() => {
    if (!enabled) return;
    let pending: string | null = null;
    let timer: number | undefined;
    const onKey = (e: KeyboardEvent) => {
      const m = ref.current;
      const k = e.key;
      const mod = e.metaKey || e.ctrlKey;
      if (mod) {
        const h = m[`mod+${k.toLowerCase()}`];
        if (h) {
          e.preventDefault();
          h(e);
        }
        return;
      }
      if (e.altKey) return;
      if (isTyping(e.target) && k !== "Escape") return;
      if (pending) {
        const h = m[`${pending} ${k.toLowerCase()}`];
        pending = null;
        window.clearTimeout(timer);
        if (h) {
          e.preventDefault();
          h(e);
          return;
        }
      }
      const seqStart = Object.keys(m).some((x) => x.startsWith(`${k.toLowerCase()} `));
      if (seqStart && !m[k]) {
        pending = k.toLowerCase();
        timer = window.setTimeout(() => (pending = null), 900);
        return;
      }
      const h = m[k] ?? m[k.toLowerCase()];
      if (h) {
        if (k !== " " || !isTyping(e.target)) e.preventDefault();
        h(e);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(timer);
    };
  }, [enabled]);
}
