import { Link } from "react-router";
import type { ConceptSummary, Target } from "@/api/types";
import { DiffWord } from "@/components/ui/DiffWord";
import { TransferBadge } from "@/components/ui/TransferBadge";
import { Flip } from "@/components/ui/Flip";
import { LangDot } from "@/components/ui/LangDot";
import { Word } from "@/components/ui/Word";
import { cn } from "@/lib/cn";

function StateRing({ c, focus }: { c: ConceptSummary; focus: Target }) {
  const s = c.study[focus]?.state;
  const known = c.triaged[focus] === "known";
  const fill = known || s === "review" ? 1 : s === "learning" || s === "relearning" ? 0.5 : 0;
  const r = 5;
  const cc = 2 * Math.PI * r;
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" className="shrink-0 -rotate-90" aria-label={known ? "Known" : s ?? "Not studied"} role="img">
      <circle cx="7" cy="7" r={r} fill="none" stroke="var(--surface-3)" strokeWidth="2" />
      {fill > 0 && <circle cx="7" cy="7" r={r} fill="none" stroke="var(--olive)" strokeWidth="2" strokeDasharray={cc} strokeDashoffset={cc * (1 - fill)} strokeLinecap="round" />}
    </svg>
  );
}

/** Grid columns shared by the desktop row and its caption header. */
export const rowGrid = (sibCount: number) => `28px minmax(140px,1.3fr) ${"minmax(90px,1fr) ".repeat(sibCount)}minmax(120px,1.3fr) 88px 14px`;

export function ConceptRowsHeader({ focus, targets, top = "top-14" }: { focus: Target; targets: Target[]; top?: string }) {
  const cols = [focus, ...targets.filter((t) => t !== focus)];
  return (
    <div className={cn("sticky z-[5] hidden items-center gap-3 border-b border-border bg-paper/92 px-3 py-2 text-[11px] font-semibold tracking-[0.06em] text-muted uppercase backdrop-blur-md lg:grid", top)} style={{ gridTemplateColumns: rowGrid(cols.length - 1) }} aria-hidden>
      <span />
      {cols.map((t) => <LangDot key={t} lang={t} size={6} />)}
      <span>Meaning</span>
      <span /><span />
    </div>
  );
}

export function ConceptRow({ c, focus, targets, selected, trailing }: { c: ConceptSummary; focus: Target; targets: Target[]; selected?: boolean; trailing?: React.ReactNode }) {
  const f = c.forms[focus];
  const sibs = targets.filter((t) => t !== focus);
  const differing = sibs.filter((t) => c.forms[t].lemma.toLowerCase() !== f.lemma.toLowerCase());
  const sel = cn(
    "relative border-b border-border transition-colors duration-[120ms] last:border-b-0 hover:bg-surface-2",
    selected && "bg-surface-3 before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:bg-accent",
  );
  return (
    <Link to={`/concept/${c.id}`} data-row className={sel}>
      {/* mobile: three lines */}
      <div className="flex min-h-16 items-center gap-3 px-1 py-2 lg:hidden">
        <span className="w-7 shrink-0 text-center text-xl" aria-hidden>{c.emoji ?? "·"}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Word lang={focus} lemma={f.lemma} article={f.article} className="min-w-0 flex-1 truncate text-[19px] leading-[26px]" />
          </div>
          <div lang="en" className="truncate text-sm text-ink-2">{c.glossEn}</div>
          {differing.length > 0 && (
            <div className="word truncate text-[13px] text-muted">
              {differing.map((t, i) => (
                <span key={t}>{i > 0 && " · "}<LangDot lang={t} size={6} className="mr-1 align-middle" /><span lang={t}>{c.forms[t].lemma}</span></span>
              ))}
            </div>
          )}
        </div>
        {trailing}
        <TransferBadge transfer={c.transfer[focus]} compact />
        <StateRing c={c} focus={focus} />
      </div>
      {/* desktop: columns */}
      <div className="hidden min-h-[52px] items-center gap-3 px-3 lg:grid" style={{ gridTemplateColumns: rowGrid(sibs.length) }}>
        <span className="text-center text-xl" aria-hidden>{c.emoji ?? "·"}</span>
        <Word lang={focus} lemma={f.lemma} article={f.article} className="truncate text-xl" />
        {sibs.map((t) => (
          <Flip as="span" key={t} className="truncate">
            <DiffWord lang={t} lemma={c.forms[t].lemma} article={null} reference={f.lemma} showChip={false} className="text-[15px] text-ink-2" />
          </Flip>
        ))}
        <span lang="en" className="line-clamp-2 text-sm text-ink-2">{c.glossEn}</span>
        <span className="flex items-center gap-1">{trailing}<TransferBadge transfer={c.transfer[focus]} /></span>
        <StateRing c={c} focus={focus} />
      </div>
    </Link>
  );
}
