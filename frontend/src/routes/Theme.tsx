import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useTheme } from "@/api/hooks";
import type { Target, TransferLabel } from "@/api/types";
import { Flip } from "@/components/ui/Flip";
import { FilterChip } from "@/components/ui/Chip";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Page } from "@/components/ui/Page";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Segmented } from "@/components/ui/Segmented";
import { Skeleton } from "@/components/ui/Skeleton";
import { LangDot } from "@/components/ui/LangDot";
import { ConceptRows, LABELS } from "@/features/concept/ConceptList";
import { useFocus } from "@/hooks/useFocus";
import { useHotkeys } from "@/hooks/useHotkeys";
import { useUpdateSettings } from "@/api/hooks";
import { Button } from "@/components/ui/Button";

const COLORS: Record<TransferLabel, string> = { free: "var(--olive)", bridge: "var(--sea)", new: "var(--surface-3)", trap: "var(--danger)" };
const TXT: Record<Target, string> = { es: "var(--lang-es)", ca: "var(--lang-ca)", it: "var(--lang-it)" };

export default function Theme() {
  const { id = "" } = useParams();
  const { data, isLoading, isError, refetch } = useTheme(id);
  const { focus, targets } = useFocus();
  const setS = useUpdateSettings();
  const nav = useNavigate();
  const [label, setLabel] = useState<TransferLabel | null>(null);
  const [sub, setSub] = useState<string | null>(null);
  useHotkeys(Object.fromEntries(targets.map((t, i) => [String(i + 1), () => setS.mutate({ focusLang: t })])));

  const concepts = useMemo(() => data?.concepts ?? [], [data]);
  const shown = useMemo(() => concepts.filter((c) => (!label || c.transfer[focus].label === label) && (!sub || c.subtheme === sub)), [concepts, label, sub, focus]);
  const dist = useMemo(() => {
    const d: Record<TransferLabel, number> = { free: 0, bridge: 0, new: 0, trap: 0 };
    concepts.forEach((c) => d[c.transfer[focus].label]++);
    return d;
  }, [concepts, focus]);

  if (isError) return <Page><ErrorState onRetry={() => void refetch()} /></Page>;
  if (isLoading || !data) return <Page wide><Skeleton className="mb-3 h-3 w-20" /><Skeleton className="mb-6 h-9 w-1/2" />{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="mb-2 h-[52px]" />)}</Page>;
  const t = data.theme;
  const untriaged = (sid: string) => concepts.some((c) => c.subtheme === sid && !c.triaged[focus] && !c.study[focus]);

  return (
    <Page wide>
      <div className="lg:grid lg:grid-cols-[1fr_280px] lg:gap-8">
        <div className="min-w-0">
          <div className="mb-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase">Theme</div>
          <h1 className="word text-[28px] leading-[34px] font-[550] tracking-[-0.015em] lg:text-[34px] lg:leading-10" style={{ fontVariationSettings: '"opsz" 48, "SOFT" 30' }}><span aria-hidden className="mr-2.5 inline-flex size-10 items-center justify-center rounded-lg bg-surface-2 align-[2px] text-2xl leading-none">{t.emoji ?? "·"}</span>{t.title.en}</h1>
          <p className="mt-2 flex flex-wrap gap-x-1 text-sm">
            {targets.map((l, i) => (<Flip as="span" key={l}>{i > 0 && <span className="text-faint"> · </span>}<span lang={l} className="text-ink-2"><LangDot lang={l} code={false} size={6} className="mr-1.5" />{t.title[l]}</span></Flip>))}
          </p>
          <div className="sticky top-14 z-[5] -mx-5 mt-5 mb-2 flex h-12 items-center gap-2 overflow-x-auto bg-paper/92 px-5 backdrop-blur-md no-scrollbar lg:mx-0 lg:px-0">
            <FilterChip on={!sub} onClick={() => setSub(null)}>All</FilterChip>
            {t.subthemes.map((s) => <FilterChip key={s.id} on={sub === s.id} onClick={() => setSub(sub === s.id ? null : s.id)}>{s.title}</FilterChip>)}
            <span className="mx-1 h-4 w-px shrink-0 bg-border" />
            {LABELS.map((l) => <FilterChip key={l.v} on={label === l.v} onClick={() => setLabel(label === l.v ? null : l.v)}>{l.t} <span className="tnum">{dist[l.v]}</span></FilterChip>)}
            <Segmented className="ml-auto hidden shrink-0 lg:inline-flex" label="Language" value={focus} onChange={(v) => setS.mutate({ focusLang: v })} options={targets.map((l) => ({ value: l, label: l.toUpperCase() }))} />
          </div>
          {shown.length === 0 ? (
            <EmptyState title={label === "trap" ? `No traps in ${t.title.en}. Rare, enjoy it.` : "Nothing matches."} body="Try another filter." />
          ) : (
            t.subthemes.filter((s) => !sub || s.id === sub).map((s, si) => {
              const rows = shown.filter((c) => c.subtheme === s.id);
              if (!rows.length) return null;
              return (
                <section key={s.id} className="mb-8">
                  <div className="mb-1 flex items-baseline gap-2">
                    <h2 className="text-xl leading-7 font-semibold">{s.title}</h2>
                    <span className="tnum text-sm text-muted">{rows.length}</span>
                    {untriaged(s.id) && <Button variant="ghost" size="sm" className="ml-auto" onClick={() => nav("/triage")}>Check these words</Button>}
                  </div>
                  <ConceptRows items={rows} focus={focus} targets={targets} headerTop={si === 0 ? "top-[104px]" : false} />
                </section>
              );
            })
          )}
        </div>
        <aside className="sticky top-20 hidden h-fit space-y-6 lg:block">
          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="mb-3 text-xs font-semibold tracking-[0.06em] text-muted uppercase">Progress</h3>
            <div className="flex justify-between">
              {targets.map((l) => {
                const p = t.progress[l];
                const pct = Math.round(((p.studied + p.known) / Math.max(1, t.conceptCount)) * 100);
                return (
                  <div key={l} className="flex flex-col items-center gap-1.5">
                    <ProgressRing pct={pct} size={40} color={TXT[l]} label={`${pct}% of ${l}`}><span className="tnum text-[11px] font-semibold">{pct}</span></ProgressRing>
                    <LangDot lang={l} />
                  </div>
                );
              })}
            </div>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="mb-3 text-xs font-semibold tracking-[0.06em] text-muted uppercase">Transfer for {focus.toUpperCase()}</h3>
            <div className="flex h-2.5 overflow-hidden rounded-full">
              {LABELS.map((l) => <div key={l.v} style={{ flex: dist[l.v], background: COLORS[l.v] }} />)}
            </div>
            <ul className="mt-3 space-y-1 text-sm">
              {LABELS.map((l) => (<li key={l.v} className="flex justify-between"><span className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: COLORS[l.v] }} />{l.t}</span><span className="tnum text-muted">{dist[l.v]}</span></li>))}
            </ul>
          </div>
          <Link to="/triage" className="block text-sm text-accent-text hover:underline">Check which words you already know →</Link>
        </aside>
      </div>
    </Page>
  );
}
