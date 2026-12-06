import { TriangleAlert } from "lucide-react";
import type { ConceptDetail, Lang } from "@/api/types";
import { AudioButton } from "@/components/ui/AudioButton";
import { LangDot } from "@/components/ui/LangDot";
import { cn } from "@/lib/cn";
import { similarity } from "@/lib/diff";
import { useLangOrder } from "@/hooks/useLangOrder";
import { isRomance, isTargetLang, linkBetween, otherPairs } from "@/lib/parallel";
import { ContrastWord, LinkBadge } from "./ContrastWord";
import { InfoChip } from "@/components/ui/Chip";

const GENDER: Record<string, string> = { m: "masc.", f: "fem.", mf: "m/f" };

/**
 * The six-language matrix for one concept: stacked cards on mobile, an auto-fitting grid on desktop.
 * Audio exists only for the learning languages (ES, CA, IT); known languages never show a play button.
 */
export function ParallelMatrix({
  c, langs, anchor, vocalized, showIpa,
}: { c: ConceptDetail; langs: Lang[]; anchor: Lang | null; vocalized: boolean; showIpa: boolean }) {
  const shown = useLangOrder(langs);
  const anchorForm = anchor ? c.forms[anchor] : undefined;
  const pairs = otherPairs(c.links, shown, anchor);
  return (
    <div>
      <ul className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface lg:grid lg:grid-cols-[repeat(auto-fit,minmax(170px,1fr))] lg:gap-px lg:bg-border" aria-label="Parallel forms">
        {shown.map((l) => {
          const f = c.forms[l];
          const isAnchor = l === anchor;
          const link = anchor && !isAnchor ? linkBetween(c.links, anchor, l) : undefined;
          const trap = isTargetLang(l) && c.falseFriends.some((ff) => ff.lang === l);
          const rootless = !isAnchor && anchorForm && isRomance(l) && isRomance(anchor!) && similarity(f.lemma, anchorForm.lemma) < 0.4;
          return (
            <li key={l} className={cn("min-w-0 border-b border-border bg-surface p-4 last:border-b-0 lg:border-b-0", isAnchor && "bg-surface-2")}>
              <div className="mb-2 flex items-center gap-2">
                <LangDot variant="flag" lang={l} />
                {isAnchor && <span className="text-[11px] font-semibold tracking-[0.06em] text-muted uppercase">anchor</span>}
                {isTargetLang(l) && (
                  <AudioButton audioRef={`c:${c.id}:${l}`} lang={l} text={f.lemma} label={`${f.lemma}, ${l}`} size="compact" className="ml-auto" />
                )}
              </div>
              <ContrastWord lang={l} form={f} anchorLang={anchor} anchorForm={anchorForm} vocalized={vocalized} className="text-[26px] leading-8 lg:text-[28px] lg:leading-9" />
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
                {showIpa && f.ipa && <span className="font-mono text-[13px]">/{f.ipa}/</span>}
                {f.gender && <span className="text-[13px]">{GENDER[f.gender] ?? f.gender}</span>}
              </div>
              {(link || rootless || trap) && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {link && <LinkBadge type={link.type} />}
                  {rootless && <InfoChip tone="sea" className="h-5 text-[11px]">different root</InfoChip>}
                  {trap && !link && <InfoChip tone="danger" className="h-5 text-[11px]"><TriangleAlert size={11} aria-hidden />trap</InfoChip>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {pairs.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Other links between selected languages">
          {pairs.map((p, i) => (
            <li key={i} className="inline-flex items-center gap-1.5 text-[13px] text-ink-2">
              <LangDot variant="flag" lang={p.a} code /> <span aria-hidden className="text-faint">↔</span> <LangDot variant="flag" lang={p.b} code />
              <LinkBadge type={p.type} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
