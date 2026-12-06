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
  const free = Math.round(d.freeWordsPct);
  const readable = d.readablePct ?? free + Math.round(d.bridgeWordsPct ?? 0);
  const weekReviews = [...st.heatmap].sort((a, b) => a.date.localeCompare(b.date)).slice(-7).reduce((n, h) => n + h.count, 0);
  const max = Math.max(1, ...st.heatmap.map((h) => h.count));
  const fmax = Math.max(1, ...st.forecast.map((x) => x.due));
  return (
    <Page wide>
      <PageHead title="Progress" sub="Readable means words you can understand at sight, from what you already know or have learned." right={<Segmented label="Language" value={lang} onChange={setLang} options={targets.map((t) => ({ value: t, label: t.toUpperCase() }))} />} />
      <div className="lg:grid lg:grid-cols-[1fr_1fr] lg:gap-6">
        <div className="min-w-0">
          <section className="flex items-center gap-5 rounded-xl border border-border bg-surface p-5">
            <ProgressRing pct={free} extra={Math.max(0, readable - free)} size={120} label={`${free}% of ${NAME[lang]} readable at sight${readable > free ? `, ${readable}% with one rule or anchor` : ""}`}><span className="tnum word text-[40px] leading-none">{free}<span className="text-xl">%</span></span></ProgressRing>
            <div><p className="text-[17px] leading-6">of {NAME[lang]} you can read at sight.{readable > free && <> <strong className="tnum font-semibold text-sea-text">{readable}%</strong> with one rule or anchor.</>}</p><p className="tnum mt-1 text-sm text-muted">{d.knownCount} known · {d.studiedCount} learning · {d.matureCount} mature</p></div>
          </section>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <StatTile label="Reviews" value={weekReviews} sub="this week" />
            <StatTile label="Retention" value={st.retention30d === null ? "–" : `${Math.round(st.retention30d * 100)}%`} sub={st.retention30d === null ? "after 10 reviews" : "30 days"} />
            <StatTile label="Due" value={st.dueToday} sub="today" />
          </div>
          <Overline className="mt-8">Activity</Overline>
          <div className="rounded-lg border border-border bg-surface p-4">
            <div className="grid grid-flow-col grid-rows-7 gap-[3px]" style={{ gridTemplateColumns: "repeat(18, minmax(0, 1fr))" }} role="img" aria-label="Reviews in the last 120 days">
              {st.heatmap.map((h) => <span key={h.date} title={`${h.date} · ${h.count} reviews`} className="aspect-square w-full rounded-[2px]" style={{ background: HEAT[h.count === 0 ? 0 : Math.min(4, Math.ceil((h.count / max) * 4))] }} />)}
            </div>
          </div>
          <Overline className="mt-8">Next 14 days</Overline>
          <div className="flex h-20 items-end gap-1.5 rounded-lg border border-border bg-surface p-4">{st.forecast.map((x, i) => <div key={x.date} title={`${x.date} · ${x.due}`} className="flex-1 rounded-[2px]" style={{ height: `${Math.max(6, (x.due / fmax) * 100)}%`, background: i === 0 ? "var(--accent)" : "var(--surface-3)" }} />)}</div>
        </div>
        <div className="min-w-0">
          <div className="mt-8 flex items-baseline justify-between lg:mt-0"><Overline>Sibling mix-ups</Overline>{p.data.interference.length > 0 && <Link to="/drills/contrast" className="text-sm font-semibold text-accent-text hover:underline">Drill these</Link>}</div>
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
          {!p.data.byTheme.some((t) => targets.some((l) => t.studiedPct[l] > 0)) ? <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">Study a theme to see it here.</p> : (
          <ul className="space-y-3 rounded-lg border border-border bg-surface p-4">
            {p.data.byTheme.map((t) => { const th = meta.data?.themes.find((x) => x.id === t.themeId); return (
              <li key={t.themeId}><div className="mb-1 flex items-center gap-2 text-sm"><span>{th?.emoji}</span><span className="font-medium">{th?.title.en ?? t.themeId}</span><span className="tnum ml-auto text-muted">{targets.map((l) => `${l} ${t.studiedPct[l]}`).join("  ")}</span></div>
                <div className="space-y-1">{targets.map((l) => <div key={l} className="h-[3px] rounded-full bg-surface-3"><div className="h-full rounded-full" style={{ width: `${t.studiedPct[l]}%`, background: `var(--lang-${l})` }} /></div>)}</div></li>
            ); })}
          </ul>
          )}
        </div>
      </div>
    </Page>
  );
}
