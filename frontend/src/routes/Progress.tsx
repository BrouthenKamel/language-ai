import { Link } from "react-router";
import { useMeta, useProgress, useSrsStats } from "@/api/hooks";
import type { Target } from "@/api/types";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { LangDot } from "@/components/ui/LangDot";
import { Overline, Page, PageHead } from "@/components/ui/Page";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Segmented } from "@/components/ui/Segmented";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { useFocus } from "@/hooks/useFocus";
import { useState } from "react";

const NAME: Record<Target, string> = { es: "Spanish", ca: "Catalan", it: "Italian" };
const HEAT = ["var(--heat-0)", "var(--heat-1)", "var(--heat-2)", "var(--heat-3)", "var(--heat-4)"];

export default function Progress() {
  const p = useProgress();
  const s = useSrsStats();
  const meta = useMeta();
  const { focus: f0, targets } = useFocus();
  const [lang, setLang] = useState<Target>(f0);
  if (p.isError || s.isError) return <Page><ErrorState onRetry={() => { void p.refetch(); void s.refetch(); }} /></Page>;
  if (!p.data || !s.data) return <Page><Skeleton className="mb-4 h-10 w-1/2" /><Skeleton className="h-48" /></Page>;
  const d = p.data.byLang[lang];
  const st = s.data;
  const max = Math.max(1, ...st.heatmap.map((h) => h.count));
  const fmax = Math.max(1, ...st.forecast.map((x) => x.due));
  return (
    <Page wide>
      <PageHead title="Progress" right={<Segmented label="Language" value={lang} onChange={setLang} options={targets.map((t) => ({ value: t, label: t.toUpperCase() }))} />} />
      <div className="lg:grid lg:grid-cols-[1fr_1fr] lg:gap-6">
        <div className="min-w-0">
          <section className="flex items-center gap-5 rounded-xl border border-border bg-surface p-5">
            <ProgressRing pct={d.freeWordsPct} size={120} label={`${d.freeWordsPct}% of ${NAME[lang]} readable`}><span className="tnum word text-[40px] leading-none">{d.freeWordsPct}<span className="text-xl">%</span></span></ProgressRing>
            <div><p className="text-[17px] leading-6">of {NAME[lang]} you can already read.</p><p className="tnum mt-1 text-sm text-muted">{d.knownCount} known · {d.studiedCount} learning · {d.matureCount} mature</p></div>
          </section>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <StatTile label="Streak" value={st.streakDays} sub="days" />
            <StatTile label="Retention" value={st.retention30d === null ? "–" : `${Math.round(st.retention30d * 100)}%`} sub="30 days" />
            <StatTile label="Due" value={st.dueToday} sub="today" />
          </div>
          <Overline className="mt-8">Activity</Overline>
          <div className="overflow-x-auto rounded-lg border border-border bg-surface p-4 no-scrollbar">
            <div className="grid grid-flow-col grid-rows-7 gap-[3px]" style={{ gridAutoColumns: "11px" }} role="img" aria-label="Reviews in the last 120 days">
              {st.heatmap.map((h) => <span key={h.date} title={`${h.date} · ${h.count} reviews`} className="size-[11px] rounded-[2px]" style={{ background: HEAT[h.count === 0 ? 0 : Math.min(4, Math.ceil((h.count / max) * 4))] }} />)}
            </div>
          </div>
          <Overline className="mt-8">Next 14 days</Overline>
          <div className="flex h-20 items-end gap-1.5 rounded-lg border border-border bg-surface p-4">{st.forecast.map((x, i) => <div key={x.date} title={`${x.date} · ${x.due}`} className="flex-1 rounded-[2px]" style={{ height: `${Math.max(6, (x.due / fmax) * 100)}%`, background: i === 0 ? "var(--accent)" : "var(--surface-3)" }} />)}</div>
        </div>
        <div className="min-w-0">
          <Overline className="mt-8 lg:mt-0">Sibling mix-ups</Overline>
          {p.data.interference.length === 0 ? <EmptyState title="No sibling mix-ups yet." body="Give it a week of Catalan." /> : (
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
              {p.data.interference.map((x) => (
                <li key={x.conceptId + x.givenLang}><Link to={`/concept/${x.conceptId}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2" style={{ borderLeft: `2px solid var(--lang-${x.givenLang})` }}>
                  <LangDot lang={x.expectedLang} code={false} /><span lang={x.expectedLang} className="word text-lg">{x.expected}</span><span className="text-faint">⇄</span><LangDot lang={x.givenLang} code={false} /><span lang={x.givenLang} className="word text-lg">{x.given}</span><span className="tnum ml-auto text-sm text-muted">×{x.count}</span>
                </Link></li>
              ))}
            </ul>
          )}
          <Overline className="mt-8">By theme</Overline>
          <ul className="space-y-3 rounded-lg border border-border bg-surface p-4">
            {p.data.byTheme.map((t) => { const th = meta.data?.themes.find((x) => x.id === t.themeId); return (
              <li key={t.themeId}><div className="mb-1 flex items-center gap-2 text-sm"><span>{th?.emoji}</span><span className="font-medium">{th?.title.en ?? t.themeId}</span><span className="tnum ml-auto text-muted">{targets.map((l) => `${l} ${t.studiedPct[l]}`).join("  ")}</span></div>
                <div className="space-y-1">{targets.map((l) => <div key={l} className="h-[3px] rounded-full bg-surface-3"><div className="h-full rounded-full" style={{ width: `${t.studiedPct[l]}%`, background: `var(--lang-${l})` }} /></div>)}</div></li>
            ); })}
          </ul>
        </div>
      </div>
    </Page>
  );
}
