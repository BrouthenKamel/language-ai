import { useSyncExternalStore } from "react";

const Q = "(min-width: 1024px)";
const mq = () => (typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(Q) : null);
const subscribe = (cb: () => void) => {
  const m = mq();
  m?.addEventListener("change", cb);
  return () => m?.removeEventListener("change", cb);
};

/** True at the lg breakpoint and up (and where matchMedia is unavailable, e.g. tests). */
export const useIsDesktop = () => useSyncExternalStore(subscribe, () => mq()?.matches ?? true, () => true);
