import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Search, SlidersHorizontal, TriangleAlert } from "lucide-react";
import { useMeta } from "@/api/hooks";
import { useParallel } from "@/api/parallel";
import type { ParallelContrast, ParallelRow, Target } from "@/api/types";
import { Button } from "@/components/ui/Button";
import { FilterChip, InfoChip } from "@/components/ui/Chip";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { LangDot } from "@/components/ui/LangDot";
import { LangSelector } from "@/components/ui/LangSelector";
import { Page, PageHead } from "@/components/ui/Page";
import { Skeleton } from "@/components/ui/Skeleton";
import { ContrastWord } from "@/features/parallel/ContrastWord";
import { useParallelPrefs } from "@/hooks/useParallelPrefs";
import { useLangOrder } from "@/hooks/useLangOrder";
import { useSettings } from "@/hooks/useSettings";
import { cn } from "@/lib/cn";
import { isTargetLang, sortLangs } from "@/lib/parallel";

const CONTRASTS: { v: ParallelContrast; t: string }[] = [
  { v: "all", t: "Show all" },
  { v: "diverge", t: "Targets diverge" },
  { v: "false_friend", t: "False-friend traps" },
  { v: "arabic_loan", t: "Arabic loanwords" },
];
const PAGE = 100;

function Row({ r, langs, anchor, vocalized }: { r: ParallelRow; langs: ReturnType<typeof sortLangs>; anchor: ReturnType<typeof useParallelPrefs>["anchor"]; vocalized: boolean }) {
  const nav = useNavigate();
  const af = anchor ? r.forms[anchor] : undefined;
  return (
    <tr onClick={() => nav(`/concept/${r.id}`)} className="group cursor-pointer border-b border-border last:border-b-0 hover:bg-surface-2">
      <th scope="row" className="sticky left-0 z-[1] w-[96px] min-w-[96px] border-r border-border bg-surface px-2 py-2.5 text-left align-top font-normal lg:px-3 group-hover:bg-surface-2 lg:w-[190px] lg:min-w-[190px]">
        <Link to={`/concept/${r.id}`} onClick={(e) => e.stopPropagation()} className="flex items-start gap-1.5 text-[13px] leading-[18px] lg:gap-2 lg:text-[14px] lg:leading-5 text-ink-2 hover:text-ink">
          <span aria-hidden className="hidden text-lg leading-5 sm:inline">{r.emoji}</span>
          <span className="min-w-0">{r.glossEn}</span>
        </Link>
        {(r.arabicLoan || r.falseFriendLangs.length > 0) && (
          <div className="mt-1 flex flex-wrap gap-1 sm:pl-7">
            {r.falseFriendLangs.length > 0 && <InfoChip tone="danger" className="h-5 text-[11px]"><TriangleAlert size={11} aria-hidden />trap</InfoChip>}
            {r.arabicLoan && <InfoChip tone="sea" className="h-5 text-[11px]">from Arabic</InfoChip>}
          </div>
        )}
      </th>
      {langs.map((l) => (
        <td key={l} className={cn("min-w-[112px] px-3 py-2.5 lg:min-w-[124px] align-top", l === "ar" && "text-right")}>
          <ContrastWord lang={l} form={r.forms[l]} anchorLang={anchor} anchorForm={af} vocalized={vocalized} compact className="text-[18px] leading-6 whitespace-nowrap" />
          {isTargetLang(l) && r.falseFriendLangs.includes(l as Target) && (
            <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-danger"><TriangleAlert size={11} aria-hidden />trap</span>
          )}
        </td>
      ))}
    </tr>
  );
}

/** The "Rosetta" table: one row per concept, one column per selected language. */
export default function Parallel() {
  const [sp, setSp] = useSearchParams();
  const theme = sp.get("theme") ?? undefined;
  const subtheme = sp.get("sub") ?? undefined;
  const contrast = (sp.get("contrast") as ParallelContrast | null) ?? "all";
  const q = sp.get("q") ?? "";
  const [qInput, setQInput] = useState(q);
  const [limit, setLimit] = useState(PAGE);
  const [langsOpen, setLangsOpen] = useState(false);
  const par = useParallelPrefs();
  const { settings } = useSettings();
  const meta = useMeta();
  const data = useParallel({ theme, subtheme, q: q || undefined, contrast, limit });

  const patch = (p: Record<string, string | undefined>) => {
    const n = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(p)) {
      if (v) n.set(k, v);
      else n.delete(k);
    }
    setSp(n, { replace: true });
    setLimit(PAGE);
  };
  useEffect(() => {
    const t = setTimeout(() => qInput !== q && patch({ q: qInput.trim() || undefined }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qInput]);

  const themes = meta.data?.themes ?? [];
  const subs = themes.find((t) => t.id === theme)?.subthemes ?? [];
  const langs = sortLangs(par.langs);
  const cols = useLangOrder(par.langs);
  const vocalized = settings.showArabicVocalized;
  const items = data.data?.items ?? [];

  return (
    <Page wide>
      <PageHead overline="Parallel" title="Six languages, side by side" sub="Pick the languages you want to compare, then browse." />
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[200px] flex-1 lg:max-w-[320px]">
            <span className="sr-only">Search in six languages</span>
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" aria-hidden />
            <input
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              placeholder="Search any language"
              className="h-10 w-full rounded-md border border-border-strong bg-surface-2 pr-3 pl-9 text-base outline-none focus:border-sea"
            />
          </label>
          <label className="block">
            <span className="sr-only">Theme</span>
            <select
              value={theme ?? ""}
              onChange={(e) => patch({ theme: e.target.value || undefined, sub: undefined })}
              className="h-10 rounded-md border border-border-strong bg-surface-2 px-3 text-base outline-none focus:border-sea"
            >
              <option value="">All themes</option>
              {themes.map((t) => <option key={t.id} value={t.id}>{t.emoji} {t.title.en}</option>)}
            </select>
          </label>
          <Button variant="secondary" size="md" aria-expanded={langsOpen} onClick={() => setLangsOpen((o) => !o)}>
            <SlidersHorizontal size={16} aria-hidden /> Languages
            <span className="ml-1 flex items-center gap-1">{langs.map((l) => <LangDot key={l} lang={l} size={6} code={false} />)}</span>
          </Button>
        </div>
        {langsOpen && <div className="rounded-lg border border-border bg-surface p-4"><LangSelector value={par.langs} onChange={par.setLangs} anchor={par.anchor} onAnchor={par.setAnchor} /></div>}
        {subs.length > 0 && (
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 no-scrollbar lg:mx-0 lg:px-0">
            <FilterChip on={!subtheme} onClick={() => patch({ sub: undefined })}>All</FilterChip>
            {subs.map((s) => <FilterChip key={s.id} on={subtheme === s.id} onClick={() => patch({ sub: subtheme === s.id ? undefined : s.id })}>{s.title}</FilterChip>)}
          </div>
        )}
        <div role="group" aria-label="Contrast filter" className="-mx-5 flex gap-2 overflow-x-auto px-5 no-scrollbar lg:mx-0 lg:px-0">
          {CONTRASTS.map((c) => <FilterChip key={c.v} on={contrast === c.v} onClick={() => patch({ contrast: c.v === "all" ? undefined : c.v })}>{c.t}</FilterChip>)}
          {data.data && <span className="ml-auto self-center text-[13px] whitespace-nowrap text-muted tnum">{data.data.total} concepts</span>}
        </div>
      </div>

      <div className="mt-4">
        {data.isError ? (
          <ErrorState onRetry={() => void data.refetch()} />
        ) : data.isLoading ? (
          <div className="space-y-2">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : items.length === 0 ? (
          <EmptyState title="Nothing matches." body="Loosen the contrast filter, or try another theme or word." />
        ) : (
          <>
            <div className="-mx-5 overflow-x-auto border-y border-border bg-surface lg:mx-0 lg:rounded-lg lg:border" tabIndex={0} aria-label="Parallel table, scrolls sideways">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-border bg-surface-2">
                    <th scope="col" className="sticky left-0 z-[2] border-r border-border bg-surface-2 px-2 py-2 text-xs lg:px-3 font-semibold tracking-[0.06em] text-muted uppercase">Meaning</th>
                    {cols.map((l) => (
                      <th key={l} scope="col" className={cn("px-3 py-2", l === "ar" && "text-right")}><LangDot variant="flag" lang={l} /></th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((r) => <Row key={r.id} r={r} langs={cols} anchor={par.anchor} vocalized={vocalized} />)}
                </tbody>
              </table>
            </div>
            {data.data && data.data.total > items.length && (
              <div className="mt-4 flex justify-center">
                <Button variant="secondary" loading={data.isFetching} onClick={() => setLimit((n) => n + PAGE)}>Show more</Button>
              </div>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
