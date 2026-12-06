import { createContext, Suspense, useContext, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { ArrowLeft, Moon, Search, Sun } from "lucide-react";
import { useSrsStats } from "@/api/hooks";
import { Wordmark } from "@/components/ui/Icons";
import { Kbd } from "@/components/ui/Kbd";
import { cn } from "@/lib/cn";
import { orderedTargets, useApplyTheme, useSettings } from "@/hooks/useSettings";
import { useHotkeys, type HotkeyMap } from "@/hooks/useHotkeys";
import { ErrorBoundary } from "./ErrorBoundary";
import { MORE_NAV, NAV, PRIMARY, SECONDARY, SETTINGS_NAV, isFocusRoute, type NavItem } from "./nav";
import { Palette } from "./Palette";
import { ShortcutSheet } from "./ShortcutSheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { LangDot } from "@/components/ui/LangDot";

interface ShellCtx {
  openPalette: () => void;
}
const Ctx = createContext<ShellCtx>({ openPalette: () => undefined });
export const useShell = () => useContext(Ctx);

function DueBadge() {
  const { data } = useSrsStats();
  const n = data?.dueToday ?? 0;
  if (!n) return null;
  return <span className="tnum ml-auto rounded-full bg-saffron-tint px-1.5 text-[11px] font-semibold text-saffron-text lg:ml-auto">{n}</span>;
}

function SideItem({ n, due }: { n: NavItem; due?: boolean }) {
  const { pathname } = useLocation();
  const active = n.match(pathname);
  return (
    <NavLink
      to={n.to}
      className={cn("group flex h-9 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-[120ms]", active ? "bg-surface-3 text-ink" : "text-ink-2 hover:bg-surface-2")}
    >
      <n.icon size={18} strokeWidth={1.75} />
      {n.label}
      {due && <DueBadge />}
      {n.key && <Kbd className="ml-auto opacity-0 transition group-hover:opacity-100">{n.key === "," ? "g ," : `g ${n.key}`}</Kbd>}
    </NavLink>
  );
}

function Sidebar({ openPalette }: { openPalette: () => void }) {
  const { settings } = useSettings();
  const order = orderedTargets(settings);
  const all = settings.phase === "spain" ? (["es", "ca", "it"] as const) : (["it", "es", "ca"] as const);
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-[248px] flex-col border-r border-border bg-paper px-3 py-4 lg:flex">
      <Link to="/" className="mb-5 px-3 pt-1"><Wordmark /></Link>
      <button onClick={openPalette} className="mb-4 flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm text-muted hover:bg-surface-2">
        <Search size={15} /> Search <span className="ml-auto flex gap-1"><Kbd>⌘</Kbd><Kbd>K</Kbd></span>
      </button>
      <nav className="flex flex-col gap-0.5">{PRIMARY.map((n) => <SideItem key={n.to} n={n} due={n.to === "/study"} />)}</nav>
      <div className="my-3 border-t border-border" />
      <nav className="flex flex-col gap-0.5">{SECONDARY.map((n) => <SideItem key={n.to} n={n} />)}</nav>
      <div className="mt-auto space-y-2">
        <Link to="/settings" className="block rounded-md border border-border px-3 py-2 hover:bg-surface-2" aria-label="Phase focus">
          <div className="text-[11px] font-semibold tracking-[0.06em] text-muted uppercase">Phase: {settings.phase === "spain" ? "Spain" : "Italy"}</div>
          <div className="mt-1 flex gap-3">
            {all.map((t, i) => (
              <span key={t} className={cn("flex items-center gap-1.5 font-semibold", i === 2 && "opacity-50", !order.includes(t) && "line-through opacity-30")}>
                <LangDot lang={t} code={false} />
                <span className={cn("text-xs", i === 2 ? "lowercase" : "uppercase")}>{t}</span>
              </span>
            ))}
          </div>
        </Link>
        <SideItem n={SETTINGS_NAV} />
      </div>
    </aside>
  );
}

function TabBar() {
  const { pathname } = useLocation();
  const items = [...PRIMARY, MORE_NAV];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/90 pb-safe backdrop-blur-md lg:hidden" aria-label="Main">
      <div className="mx-auto flex h-16 max-w-[640px]">
        {items.map((n) => {
          const active = n.match(pathname);
          return (
            <NavLink key={n.to} to={n.to} className={cn("relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium", active ? "text-ink" : "text-muted")}>
              {active && <span className="absolute top-0 h-0.5 w-4 rounded-full bg-accent" />}
              <span className="relative">
                <n.icon size={22} strokeWidth={1.75} />
                {n.to === "/study" && <MobileDue />}
              </span>
              {n.label}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
function MobileDue() {
  const { data } = useSrsStats();
  if (!data?.dueToday) return null;
  return <span className="tnum absolute -top-1.5 left-3 rounded-full bg-saffron-tint px-1.5 text-[10px] leading-4 font-semibold text-saffron-text">{data.dueToday}</span>;
}

function Header({ openPalette }: { openPalette: () => void }) {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const { settings, update } = useSettings();
  const depth = pathname.split("/").filter(Boolean).length;
  const dark = document.documentElement.dataset.theme === "dark";
  const crumb = NAV.find((n) => n.match(pathname) && n.to !== "/")?.label;
  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b border-transparent bg-paper/92 px-5 pt-[env(safe-area-inset-top)] backdrop-blur-md lg:px-8">
      <div className="flex flex-1 items-center gap-2">
        {depth > 1 ? (
          <button onClick={() => nav(-1)} aria-label="Back" className="-ml-2 grid size-10 place-items-center rounded-md hover:bg-surface-2 lg:hidden"><ArrowLeft size={20} /></button>
        ) : (
          <Link to="/" className="lg:hidden"><Wordmark /></Link>
        )}
        {crumb && <span className="hidden text-sm text-muted lg:inline">{crumb}{depth > 1 && " ›"}</span>}
      </div>
      <button onClick={openPalette} aria-label="Search" className="grid size-10 place-items-center rounded-md text-ink-2 hover:bg-surface-2 lg:hidden"><Search size={20} /></button>
      <button onClick={openPalette} className="hidden h-8 items-center gap-2 rounded-md border border-border bg-surface px-2.5 text-[13px] text-muted hover:bg-surface-2 lg:flex"><Search size={14} />Search <Kbd>⌘K</Kbd></button>
      <button onClick={() => update({ theme: dark ? "light" : "dark" })} aria-label="Toggle theme" className="grid size-10 place-items-center rounded-md text-ink-2 hover:bg-surface-2 lg:size-8">
        {settings.theme === "dark" || (settings.theme === "system" && dark) ? <Sun size={19} /> : <Moon size={19} />}
      </button>
    </header>
  );
}

export function Shell() {
  const { settings, update } = useSettings();
  useApplyTheme(settings.theme);
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [palette, setPalette] = useState(false);
  const [keys, setKeys] = useState(false);
  const focus = isFocusRoute(pathname);
  const map = useMemo<HotkeyMap>(() => {
    const m: HotkeyMap = {
      "mod+k": () => setPalette((p) => !p),
      "/": () => setPalette(true),
      "?": () => setKeys((k) => !k),
      "shift+d": () => update({ theme: document.documentElement.dataset.theme === "dark" ? "light" : "dark" }),
      "D": () => update({ theme: document.documentElement.dataset.theme === "dark" ? "light" : "dark" }),
    };
    for (const n of NAV) if (n.key) m[`g ${n.key}`] = () => nav(n.to);
    return m;
  }, [nav, update]);
  useHotkeys(map);
  const ctx = useMemo(() => ({ openPalette: () => setPalette(true) }), []);
  return (
    <Ctx.Provider value={ctx}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-md focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
      {!focus && <Sidebar openPalette={ctx.openPalette} />}
      <div className={cn(!focus && "lg:pl-[248px]")}>
        {!focus && <Header openPalette={ctx.openPalette} />}
        <main id="main" className={cn(!focus && "pb-[calc(64px+env(safe-area-inset-bottom)+16px)] lg:pb-16")}>
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<div className="mx-auto max-w-[720px] space-y-4 px-5 py-6"><Skeleton className="h-4 w-24" /><Skeleton className="h-9 w-2/3" /><Skeleton className="h-40 w-full" /></div>}>
              <div key={pathname} className="page-in"><Outlet /></div>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      {!focus && <TabBar />}
      <Palette open={palette} onClose={() => setPalette(false)} />
      <ShortcutSheet open={keys} onClose={() => setKeys(false)} />
    </Ctx.Provider>
  );
}
