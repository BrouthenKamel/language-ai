import { Link } from "react-router";
import { useMeta } from "@/api/hooks";
import { ErrorState } from "@/components/ui/EmptyState";
import { Page, PageHead, Overline } from "@/components/ui/Page";
import { Skeleton } from "@/components/ui/Skeleton";
import { useFocus } from "@/hooks/useFocus";
import type { Target } from "@/api/types";

const BAR: Record<Target, string> = { es: "var(--lang-es)", ca: "var(--lang-ca)", it: "var(--lang-it)" };

export default function Explore() {
  const { data, isError, refetch } = useMeta();
  const { focus, targets } = useFocus();
  if (isError) return <Page><ErrorState onRetry={() => void refetch()} /></Page>;
  return (
    <Page wide>
      <PageHead title="Explore" sub={data ? `${data.counts.concepts.toLocaleString("en")} words · ${data.themes.length} themes` : " "} />
      <Overline>Packs</Overline>
      <div className="no-scrollbar -mx-5 mb-8 flex gap-3 overflow-x-auto px-5 lg:mx-0 lg:px-0 lg:[mask-image:linear-gradient(to_left,transparent,#000_48px)]">
        {data
          ? data.packs.map((p) => (
              <Link key={p.id} to={`/pack/${p.id}`} className="flex h-28 w-[200px] shrink-0 flex-col justify-between rounded-lg border border-border bg-surface p-4 hover:bg-surface-2/50 lg:h-[120px] lg:w-[240px]">
                <span className="text-2xl">{p.emoji}</span>
                <div>
                  <div className="font-semibold">{p.titleEn}</div>
                  <div className="text-[13px] text-muted">{p.conceptCount} words · {p.context === "all" ? "Everywhere" : p.context.toUpperCase()}</div>
                </div>
              </Link>
            ))
          : [0, 1].map((i) => <Skeleton key={i} className="h-28 w-[200px] shrink-0 lg:h-[120px] lg:w-[240px]" />)}
      </div>
      <Overline>Themes</Overline>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] lg:gap-4">
        {data
          ? data.themes.map((t) => (
              <Link key={t.id} to={`/theme/${t.id}`} className="group flex min-h-[132px] flex-col rounded-lg border border-border bg-surface p-4 transition hover:shadow-e1">
                <span className="text-2xl">{t.emoji}</span>
                <div className="word mt-2 text-xl leading-6" style={{ fontVariationSettings: '"opsz" 24' }}>{t.title.en}</div>
                <div lang={focus} className="text-[13px]" style={{ color: BAR[focus] }}>{t.title[focus]}</div>
                <div className="tnum mt-1 text-[13px] text-muted">{t.conceptCount} words · {t.subthemes.length} sections</div>
                <div className="mt-auto space-y-1 pt-3">
                  {targets.map((l) => {
                    const pr = t.progress[l];
                    const pct = t.conceptCount ? ((pr.studied + pr.known) / t.conceptCount) * 100 : 0;
                    return (
                      <div key={l} className="flex items-center gap-2">
                        <div className="h-[3px] flex-1 rounded-full bg-surface-3"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: BAR[l] }} /></div>
                        <span className="w-6 text-[11px] font-semibold tracking-[0.06em] text-muted uppercase">{l}</span>
                      </div>
                    );
                  })}
                </div>
              </Link>
            ))
          : Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[132px]" />)}
      </div>
    </Page>
  );
}
