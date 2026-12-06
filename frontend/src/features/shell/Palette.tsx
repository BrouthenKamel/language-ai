import { useEffect, useState } from "react";
import { Command } from "cmdk";
import { useNavigate } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { Compass, Moon, Play, Search, Volume2 } from "lucide-react";
import { useConcept, useMeta, useSearch } from "@/api/hooks";
import { ALL_LANGS, type Lang } from "@/api/types";
import { useSettings } from "@/hooks/useSettings";
import { LangDot } from "@/components/ui/LangDot";
import { usePhaseSwitch } from "@/hooks/usePhaseSwitch";
import { useHotkeys } from "@/hooks/useHotkeys";
import { NAV } from "./nav";
import { useToast } from "./Toasts";

const LANG_NAME: Record<Lang, string> = { es: "ES", ca: "CA", it: "IT", fr: "FR", en: "EN", ar: "AR" };

function useDebounced<T>(v: T, ms: number): T {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = window.setTimeout(() => setD(v), ms);
    return () => window.clearTimeout(t);
  }, [v, ms]);
  return d;
}

export function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const toast = useToast();
  const { settings, update } = useSettings();
  const switchPhase = usePhaseSwitch();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 120);
  const search = useSearch(dq);
  const meta = useMeta();
  useHotkeys({ Escape: onClose }, open);
  useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  const go = (to: string) => {
    onClose();
    nav(to);
  };
  const hits = q.trim() ? (search.data?.items ?? []) : [];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-start justify-center bg-black/40 px-4 pt-[12dvh] backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          onMouseDown={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 500, damping: 36 }}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-surface shadow-e2"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <Command label="Command palette" shouldFilter={false} loop>
              <div className="flex items-center gap-3 border-b border-border px-4">
                <Search size={17} className="text-muted" />
                <Command.Input
                  autoFocus
                  value={q}
                  onValueChange={setQ}
                  placeholder="Search any word in any language, or jump to…"
                  style={{ outline: "none" }}
                  className="h-14 flex-1 bg-transparent text-[16px] placeholder:text-muted"
                />
                <kbd className="font-mono text-[11px] text-muted">esc</kbd>
              </div>
              <Command.List className="max-h-[56dvh] overflow-auto p-2">
                <Command.Empty className="px-3 py-8 text-center text-sm text-muted">
                  {q.trim() && !search.isFetching ? "Nothing found. Try a French or Arabic word." : "Searching…"}
                </Command.Empty>
                {hits.length > 0 && (
                  <Command.Group heading="Words" className={GROUP}>
                    {hits.map((h) => (
                      <Item key={`${h.conceptId}${h.lang}${h.matched}`} value={`w-${h.conceptId}-${h.matched}`} onSelect={() => go(`/concept/${h.conceptId}`)}>
                        <span className="w-6 text-center text-lg">{h.emoji ?? "·"}</span>
                        <span className={h.lang === "ar" ? "ar text-lg" : "font-serif text-[16px]"} dir={h.lang === "ar" ? "rtl" : undefined}>
                          {h.matched}
                        </span>
                        <span className="rounded bg-surface-2 px-1.5 font-mono text-[10px] text-muted">{LANG_NAME[h.lang]}</span>
                        {h.lang === "fr" || h.lang === "en" || h.lang === "ar" ? <HitBridge id={h.conceptId} fallback={h.glossEn} /> : <span className="ml-auto truncate text-[13px] text-muted">{h.glossEn}</span>}
                      </Item>
                    ))}
                  </Command.Group>
                )}
                {!q.trim() && (
                  <>
                    <Command.Group heading="Go to" className={GROUP}>
                      {NAV.map((n) => (
                        <Item key={n.to} value={`go-${n.label}`} onSelect={() => go(n.to)}>
                          <n.icon size={16} className="text-muted" />
                          {n.label}
                          {n.key && (
                            <span className="ml-auto flex gap-1 font-mono text-[11px] text-muted">
                              g {n.key}
                            </span>
                          )}
                        </Item>
                      ))}
                    </Command.Group>
                    <Command.Group heading="Actions" className={GROUP}>
                      <Item value="a-study" onSelect={() => go("/study")}>
                        <Play size={16} className="text-accent" /> Start studying
                      </Item>
                      <Item value="a-phase" onSelect={() => { switchPhase(settings.phase === "spain" ? "italy" : "spain"); onClose(); }}>
                        <Compass size={16} className="text-muted" /> {settings.phase === "spain" ? "Switch to Italy phase" : "Switch to Spain phase"}
                      </Item>
                      <Item
                        value="a-theme"
                        onSelect={() => {
                          const next = settings.theme === "dark" ? "light" : "dark";
                          update({ theme: next });
                          toast(`${next === "dark" ? "Dark" : "Light"} mode`);
                          onClose();
                        }}
                      >
                        <Moon size={16} className="text-muted" /> Toggle dark mode
                      </Item>
                      <Item
                        value="a-autoplay"
                        onSelect={() => {
                          update({ autoplayAudio: !settings.autoplayAudio });
                          toast(`Autoplay ${settings.autoplayAudio ? "off" : "on"}`);
                          onClose();
                        }}
                      >
                        <Volume2 size={16} className="text-muted" /> Toggle audio autoplay
                      </Item>
                    </Command.Group>
                    <Command.Group heading="Themes" className={GROUP}>
                      {(meta.data?.themes ?? []).map((t) => (
                        <Item key={t.id} value={`t-${t.id}`} onSelect={() => go(`/theme/${t.id}`)}>
                          <span className="w-4 text-center">{t.emoji}</span> {t.title.en}
                        </Item>
                      ))}
                    </Command.Group>
                  </>
                )}
              </Command.List>
              <div className="flex items-center gap-4 border-t border-border px-4 py-2 text-[11px] text-muted">
                <span>↑↓ navigate</span>
                <span>↵ open</span>
                <span className="ml-auto">{ALL_LANGS.length} languages · accents & harakat ignored</span>
              </div>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const GROUP =
  "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.12em] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:text-muted";

/** "→ aceite · oli · olio": what a known-language hit bridges to. */
function HitBridge({ id, fallback }: { id: string; fallback: string }) {
  const { data } = useConcept(id);
  if (!data) return <span className="ml-auto truncate text-[13px] text-muted">{fallback}</span>;
  return (
    <span className="ml-auto flex min-w-0 items-center gap-1.5 truncate text-[13px] text-ink-2">
      <span aria-hidden>→</span>
      {(["es", "ca", "it"] as const).map((t) => <span key={t} className="flex items-center gap-1"><LangDot lang={t} code={false} size={6} /><span lang={t} className="word">{data.forms[t].lemma}</span></span>)}
    </span>
  );
}

function Item({ children, value, onSelect }: { children: React.ReactNode; value: string; onSelect: () => void }) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink data-[selected=true]:bg-surface-2"
    >
      {children}
    </Command.Item>
  );
}
