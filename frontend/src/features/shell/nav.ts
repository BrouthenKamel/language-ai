import { Columns3, Compass, Ellipsis, FlaskConical, Layers, MessagesSquare, Settings, Sun, Target as TargetIcon, TrendingUp, type LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  key?: string;
  match: (p: string) => boolean;
}

export const PRIMARY: NavItem[] = [
  { to: "/", label: "Today", icon: Sun, key: "t", match: (p) => p === "/" },
  { to: "/explore", label: "Explore", icon: Compass, key: "e", match: (p) => /^\/(explore|theme|pack|concept)/.test(p) },
  { to: "/study", label: "Study", icon: Layers, key: "s", match: (p) => p.startsWith("/study") },
  { to: "/scenarios", label: "Scenarios", icon: MessagesSquare, key: "c", match: (p) => p.startsWith("/scenarios") },
];
export const SECONDARY: NavItem[] = [
  { to: "/lab", label: "Patterns", icon: FlaskConical, key: "l", match: (p) => p.startsWith("/lab") },
  { to: "/parallel", label: "Parallel", icon: Columns3, match: (p) => p.startsWith("/parallel") },
  { to: "/drills", label: "Practice", icon: TargetIcon, key: "d", match: (p) => p.startsWith("/drills") },
  { to: "/progress", label: "Progress", icon: TrendingUp, key: "p", match: (p) => p.startsWith("/progress") },
];
export const SETTINGS_NAV: NavItem = { to: "/settings", label: "Settings", icon: Settings, key: ",", match: (p) => p.startsWith("/settings") };
export const MORE_NAV: NavItem = { to: "/more", label: "More", icon: Ellipsis, match: (p) => /^\/(more|lab|parallel|drills|progress|settings)/.test(p) };
export const NAV: NavItem[] = [...PRIMARY, ...SECONDARY, { to: "/triage", label: "Word check", icon: Layers, key: "f", match: (p) => p.startsWith("/triage") }, SETTINGS_NAV];

/** Routes that run in full-focus mode (no tab bar or sidebar). */
export const isFocusRoute = (p: string) => p === "/study" || p === "/triage" || /^\/scenarios\/[^/]+\/play$/.test(p) || /^\/drills\/[^/]+$/.test(p);
