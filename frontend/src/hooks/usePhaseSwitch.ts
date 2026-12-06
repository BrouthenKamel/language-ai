import { useCallback } from "react";
import type { Settings } from "@/api/types";
import { useToast } from "@/features/shell/Toasts";
import { useSettings } from "./useSettings";

const FIRST = { spain: "es", italy: "it" } as const;

/** Switch phase. Focus follows the new first target unless the user pinned a different focus. */
export function usePhaseSwitch() {
  const { settings, update } = useSettings();
  const toast = useToast();
  return useCallback(
    (phase: Settings["phase"]) => {
      if (phase === settings.phase) return;
      const pinned = settings.focusLang !== FIRST[settings.phase];
      update({ phase, ...(pinned ? {} : { focusLang: FIRST[phase] }) });
      toast(phase === "italy" ? "Benvenuto in Italia. Italian leads now." : "Bienvenido a España. Spanish leads now.");
    },
    [settings.phase, settings.focusLang, update, toast],
  );
}
