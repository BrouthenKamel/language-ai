import { orderedTargets, useSettings } from "./useSettings";
import type { Target } from "@/api/types";

/** Focus language, phase-ordered visible targets, and known languages. */
export function useFocus() {
  const { settings } = useSettings();
  const targets = orderedTargets(settings);
  const focus: Target = targets.includes(settings.focusLang) ? settings.focusLang : (targets[0] ?? "es");
  return { focus, targets, settings, known: settings.knownOrder };
}
