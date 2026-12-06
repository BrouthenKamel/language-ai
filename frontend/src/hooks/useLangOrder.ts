import type { Lang } from "@/api/types";
import { sortLangs, targetsFirst } from "@/lib/parallel";
import { useFocus } from "./useFocus";
import { useIsDesktop } from "./useIsDesktop";

/** Parallel-view language order: known then targets on desktop; targets first (phase order) on mobile. */
export function useLangOrder(langs: Lang[]): Lang[] {
  const { targets } = useFocus();
  const desktop = useIsDesktop();
  return desktop ? sortLangs(langs) : targetsFirst(langs, targets);
}
