import { Link } from "react-router";
import type { ConceptSummary, Target } from "@/api/types";
import { DiffWord } from "@/components/ui/DiffWord";
import { TransferBadge } from "@/components/ui/TransferBadge";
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

export function ConceptRow({ c, focus, targets, selected, trailing }: { c: ConceptSummary; focus: Target; targets: Target[]; selected?: boolean; trailing?: React.ReactNode }) {
  const f = c.forms[focus];
  const sibs = targets.filter((t) => t !== focus);
  return (
    <Link
      to={`/concept/${c.id}`}
      data-row
      className={cn(
        "relative flex items-center gap-3 border-b border-border px-1 py-2.5 transition-colors duration-[120ms] last:border-b-0 hover:bg-surface-2 lg:h-[52px] lg:px-3 lg:py-0",
        selected && "bg-surface-3 before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:bg-accent",
      )}
    >
      <span className="w-7 shrink-0 text-center text-xl" aria-hidden>{c.emoji ?? "·"}</span>
      <div className="min-w-0 flex-1 lg:flex lg:items-baseline lg:gap-5">
        <Word lang={focus} lemma={f.lemma} article={f.article} className="block truncate text-[19px] leading-[26px] lg:w-44 lg:shrink-0 lg:text-xl" />
        <div className="flex items-baseline gap-2 truncate text-sm text-ink-2 lg:gap-5">
          {sibs.map((t, i) => (
            <span key={t} className="truncate lg:w-32 lg:shrink-0">
              {i > 0 && <span className="mr-2 text-faint lg:hidden">·</span>}
              <DiffWord lang={t} lemma={c.forms[t].lemma} article={null} reference={f.lemma} showChip={false} className="text-sm lg:text-[15px]" />
            </span>
          ))}
          <span className="truncate text-muted">— <span lang="en">{c.glossEn}</span></span>
        </div>
      </div>
      {trailing}
      <TransferBadge transfer={c.transfer[focus]} compact className="lg:hidden" />
      <TransferBadge transfer={c.transfer[focus]} className="hidden lg:inline-flex" />
      <StateRing c={c} focus={focus} />
    </Link>
  );
}
