import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router";

/** Close a focus route: go back to where the user came from, or to `fallback` on a direct entry. */
export function useLeave() {
  const nav = useNavigate();
  const loc = useLocation();
  return useCallback((fallback: string) => (loc.key !== "default" ? nav(-1) : nav(fallback)), [nav, loc.key]);
}
