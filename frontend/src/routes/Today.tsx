import { Link, useNavigate } from "react-router";
import { ArrowRight, Inbox } from "lucide-react";
import { useMeta, useProgress, useQueueCounts, useRules, useScenarios, useSrsStats, useTriageNext } from "@/api/hooks";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Kbd } from "@/components/ui/Kbd";
import { CornerDownLeft } from "lucide-react";
import { Page, PageHead, Overline } from "@/components/ui/Page";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Skeleton } from "@/components/ui/Skeleton";
import { useFocus } from "@/hooks/useFocus";
import { useHotkeys } from "@/hooks/useHotkeys";
import { SignatureA } from "@/features/shell/SignatureA";
import { Welcome } from "@/features/onboarding/Welcome";
import { plural } from "@/lib/plural";
import { nextScenario } from "@/lib/scenarioOrder";
import type { Target } from "@/api/types";

const GREET: Record<Target, [string, string, string]> = {
  es: ["Buenos días.", "Buenas tardes.", "Buenas noches."],
  ca: ["Bon dia.", "Bona tarda.", "Bona nit."],
  it: ["Buongiorno.", "Buon pomeriggio.", "Buonasera."],
};
function greeting(l: Target, d = new Date()) {
  const m = d.getHours() * 60 + d.getMinutes();
  return GREET[l][m < 13 * 60 ? 0 : m < 20 * 60 + 30 ? 1 : 2];
}
function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

function Row({ to, emoji, title, meta }: { to: string; emoji: string; title: string; meta: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 border-b border-border py-3 last:border-b-0 hover:bg-surface-2/60">
      <span className="w-7 text-center text-xl">{emoji}</span>
      <span className="flex-1 text-[15px] font-medium">{title}</span>
      <span className="tnum text-sm text-muted">{meta}</span>
      <ArrowRight size={16} className="text-faint" />
    </Link>
  );
}

function Stat({ n, label, extra }: { n: number; label: string; extra?: React.ReactNode }) {
  return (
    <div className="tnum flex items-baseline gap-2">
      <span className="word text-[32px] leading-10" style={{ fontVariationSettings: '"opsz" 96' }}>{n}</span>
      <span className="text-muted">{label}</span>
      {extra}
    </div>
  );
}

export default function Today() {
  const nav = useNavigate();
  const { focus, settings } = useFocus();
  const stats = useSrsStats();
  const prog = useProgress();
  const counts = useQueueCounts(focus);
  const triage = useTriageNext(focus, 1);
  const meta = useMeta();
  const rules = useRules();
  const scenarios = useScenarios();
  const date = new Date();
  const dateStr = date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }).toUpperCase();
  const s = stats.data;
  const remaining = triage.data?.remaining ?? 0;
  const due = counts.data?.dueCount ?? 0;
  const fresh = counts.data?.newCount ?? 0;
  const ready = due + fresh;
  const rule = rules.data?.items.length ? rules.data.items[hash(date.toDateString()) % rules.data.items.length] : null;
  const next = scenarios.data ? nextScenario(scenarios.data.items, settings.phase) : undefined;
  useHotkeys({ Enter: () => ready && nav("/study"), t: () => nav("/triage"), r: () => rule && nav(`/lab/rules/${rule.id}`) });

  if (stats.isError) return <Page><ErrorState onRetry={() => void stats.refetch()} /></Page>;
  const loading = stats.isLoading || prog.isLoading || counts.isLoading;
  const p = prog.data?.byLang[focus];
  const firstRun = !!p && p.studiedCount + p.knownCount === 0 && (s?.reviewsToday ?? 0) === 0 && ready === 0;
  const pack = meta.data?.packs[0];
  const head = <PageHead overline={`${dateStr} · ${settings.phase === "spain" ? "SPAIN" : "ITALY"} PHASE`} title={greeting(focus, date)} />;

  if (loading) return <Page>{head}<Skeleton className="h-40 w-full" /><div className="mt-3 grid grid-cols-2 gap-3"><Skeleton className="h-24" /><Skeleton className="h-24" /></div></Page>;
  if (firstRun) return <Page>{head}<Welcome /><SignatureA lang={focus} caption="Here is where you start" /></Page>;

  const mins = Math.max(1, Math.round((ready * 15) / 60));
  const maxF = Math.max(1, ...(s?.forecast.slice(0, 7).map((f) => f.due) ?? [1]));
  return (
    <Page>
      {head}
      <div className="grid gap-3 lg:grid-cols-[1.35fr_1fr]">
        {ready > 0 ? (
          <section className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-baseline justify-between gap-3">
              <div className="flex items-baseline gap-2"><Stat n={due} label="to review" /><span className="text-faint">·</span><Stat n={fresh} label="new" /></div>
              <span className="tnum text-sm text-muted">~{mins} min</span>
            </div>
            <div className="mt-3 flex h-6 items-end gap-1.5" aria-label="Reviews due over the next 7 days">
              {s?.forecast.slice(0, 7).map((f, i) => (
                <div key={f.date} className="flex-1 rounded-[2px]" style={{ height: `${Math.max(12, (f.due / maxF) * 100)}%`, background: i === 0 ? "var(--accent)" : "var(--surface-3)" }} />
              ))}
              <span className="ml-2 self-center text-xs whitespace-nowrap text-muted">next 7 days</span>
            </div>
            <Button size="lg" className="mt-4 w-full" onClick={() => nav("/study")}>Start today's review <Kbd className="ml-auto border-transparent bg-black/20 text-accent-on"><CornerDownLeft size={11} /></Kbd></Button>
          </section>
        ) : remaining > 0 ? (
          <section className="rounded-xl border border-border bg-surface p-5">
            <EmptyState title="Review done. Time for new words." body={`${remaining.toLocaleString()} words are still unchecked. Look at 30 and say which ones you already know. It takes about two minutes.`} action={<Button size="lg" onClick={() => nav("/triage")}><Inbox size={16} />Check 30 new words</Button>} />
          </section>
        ) : (
          <section className="rounded-xl border border-border bg-surface p-5">
            <EmptyState title="Nothing due. Go outside and use it." body={next ? undefined : "Come back tomorrow."} action={next && <Button size="lg" onClick={() => nav(`/scenarios/${next.id}`)}>Next scenario: {next.titleEn}</Button>} />
          </section>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Link to="/progress" className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-surface p-4 hover:bg-surface-2/50">
            <ProgressRing pct={Math.round(p?.freeWordsPct ?? 0)} size={40} label={`${Math.round(p?.freeWordsPct ?? 0)}% of ${focus} readable`} />
            <div>
              <div className="tnum word text-[28px] leading-8" style={{ fontVariationSettings: '"opsz" 96' }}>{Math.round(p?.freeWordsPct ?? 0)}%</div>
              <div className="text-sm text-muted">{focus.toUpperCase()} readable</div>
            </div>
          </Link>
          <Link to="/triage" className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-surface p-4 hover:bg-surface-2/50">
            <Inbox size={22} className="text-sea" />
            <div>
              <div className="tnum word text-[28px] leading-8" style={{ fontVariationSettings: '"opsz" 96' }}>{remaining.toLocaleString()}</div>
              <div className="flex items-center gap-1 text-sm text-muted">words to check <Kbd>T</Kbd></div>
            </div>
          </Link>
        </div>
      </div>

      <Overline className="mt-8">Also today</Overline>
      <p className="-mt-1 mb-2 text-sm text-muted">Optional, when you have a few spare minutes.</p>
      <div className="rounded-lg border border-border bg-surface px-4">
        {next && <Row to={`/scenarios/${next.id}`} emoji={next.emoji} title={next.titleEn} meta="conversation" />}
        {pack && <Row to={`/pack/${pack.id}`} emoji={pack.emoji} title={`Pack: ${pack.titleEn}`} meta={`${pack.conceptCount} words`} />}
      </div>

      {rule && (
        <>
          <Overline className="mt-8">Pattern of the day</Overline>
          <Link to={`/lab/rules/${rule.id}`} className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4 hover:bg-surface-2/50">
            <span className="min-w-0 flex-1 font-mono text-[14px] leading-5 font-medium truncate text-sea-text">{rule.title}</span>
            {rule.coverage > 0 && <span className="tnum text-sm text-muted">{plural(rule.coverage, "word")}</span>}
            <Kbd>R</Kbd>
          </Link>
        </>
      )}
    </Page>
  );
}
