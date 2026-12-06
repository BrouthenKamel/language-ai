import { useEffect } from "react";
import { useSettingsQuery, useUpdateSettings } from "@/api/hooks";
import type { Settings, Target } from "@/api/types";

export const DEFAULT_SETTINGS: Settings = {
  focusLang: "es",
  phase: "spain",
  visibleTargets: ["es", "ca", "it"],
  knownOrder: ["fr", "en", "ar"],
  registerDefault: "formal",
  dailyNewLimit: 15,
  theme: "system",
  autoplayAudio: true,
  showIpa: true,
  showArabicVocalized: true,
  premiumAudioForSentences: false,
};

/** Settings with safe defaults while loading, plus a patch function. */
export function useSettings() {
  const q = useSettingsQuery();
  const m = useUpdateSettings();
  const settings = q.data ?? DEFAULT_SETTINGS;
  return { settings, isLoading: q.isLoading, update: (p: Partial<Settings>) => m.mutate(p) };
}

/** Targets in display order for the current phase, restricted to visible ones. */
export function orderedTargets(s: Settings): Target[] {
  const order: Target[] = s.phase === "spain" ? ["es", "ca", "it"] : ["it", "es", "ca"];
  return order.filter((t) => s.visibleTargets.includes(t));
}

/** Resolve the theme setting onto <html data-theme>, following the OS when "system". */
export function useApplyTheme(theme: Settings["theme"]) {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
      const meta = document.querySelector('meta[name="theme-color"]');
      meta?.setAttribute("content", dark ? "#151311" : "#FAF7F2");
      try {
        localStorage.setItem("pont-theme", theme);
      } catch {
        /* ignore */
      }
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
}
