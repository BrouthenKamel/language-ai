import { Link } from "react-router";
import { useMeta } from "@/api/hooks";
import { ErrorState } from "@/components/ui/EmptyState";
import { Page, PageHead, Overline } from "@/components/ui/Page";
import { Skeleton } from "@/components/ui/Skeleton";
import { useFocus } from "@/hooks/useFocus";
import type { Target } from "@/api/types";
import { Flag } from "@/components/ui/Flag";
import { LangDot } from "@/components/ui/LangDot";

const Tile = ({ emoji, size = 40 }: { emoji: string | null; size?: number }) => (
  <span aria-hidden style={{ width: size, height: size }} className="flex shrink-0 items-center justify-center rounded-lg bg-surface-2 text-[22px] leading-none">{emoji ?? "·"}</span>
);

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
                <div className="flex items-start justify-between">
                  <Tile emoji={p.emoji} />
                  {p.context !== "all" && <Flag lang={p.context} size={24} />}
                </div>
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
              <Link key={t.id} to={`/theme/${t.id}`} className="group flex min-h-[168px] flex-col rounded-lg border border-border bg-surface p-4 transition hover:shadow-e1">
                <Tile emoji={t.emoji} />
                <div className="word mt-3 text-xl leading-6" style={{ fontVariationSettings: '"opsz" 24' }}>{t.title.en}</div>
                <div lang={focus} className="flex items-center gap-1.5 text-[13px]" style={{ color: BAR[focus] }}><LangDot lang={focus} code={false} />{t.title[focus]}</div>
                <div className="tnum mt-1 text-[13px] text-muted">{t.conceptCount} words · {t.subthemes.length} sections</div>
                <div className="mt-auto space-y-1 pt-3">
                  {targets.map((l) => {
                    const pr = t.progress[l];
                    const pct = t.conceptCount ? ((pr.studied + pr.known) / t.conceptCount) * 100 : 0;
                    return (
                      <div key={l} className="flex items-center gap-2">
                        <div className="h-[3px] flex-1 rounded-full bg-surface-3"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: BAR[l] }} /></div>
                        <Flag lang={l} size={14} label={`${l.toUpperCase()} ${Math.round(pct)}%`} />
                      </div>
                    );
                  })}
                </div>
              </Link>
            ))
          : Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[168px]" />)}
      </div>
    </Page>
  );
}
