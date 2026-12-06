import { diffForms, similarity } from "@/lib/diff";
import type { Target } from "@/api/types";
import { cn } from "@/lib/cn";
import { InfoChip } from "./Chip";
import { TINT, TXT } from "./LangDot";

/**
 * Letter-level diff of a sibling against the reference form.
 * Unrelated words (low similarity) render whole, with a "different root" chip.
 */
export function DiffWord({
  lemma, reference, lang, article, className, showChip = true, isReference,
}: { lemma: string; reference: string; lang: Target; article?: string | null; className?: string; showChip?: boolean; isReference?: boolean }) {
  const art = article ? (
    <>
      <span className="opacity-60">{article}</span>
      {article.endsWith("'") ? "" : " "}
    </>
  ) : null;
  const divergent = !isReference && similarity(lemma, reference) < 0.4;
  if (isReference || lemma.toLowerCase() === reference.toLowerCase()) {
    return <span lang={lang} className={cn("word", className)}>{art}{lemma}</span>;
  }
  if (divergent) {
    return (
      <span className="inline-flex flex-col items-start gap-1">
        <span lang={lang} className={cn("word", className)}>{art}<span className={TXT[lang]}>{lemma}</span></span>
        {showChip && <InfoChip tone="sea" className="h-5 text-[11px]">different root</InfoChip>}
      </span>
    );
  }
  const segs = diffForms(lemma, reference);
  const diffs = segs.filter((s) => s.op === "diff").map((s) => s.text).join("-");
  return (
    <span lang={lang} className={cn("word", className)}>
      {art}
      <span className="sr-only">{lemma}, differs from the reference at: {diffs || "nothing"}</span>
      <span aria-hidden>
        {segs.map((s, i) =>
          s.op === "diff" ? (
            <span key={i} className={cn("rounded-[3px] px-px", TINT[lang], TXT[lang])}>{s.text}</span>
          ) : (
            <span key={i}>{s.text}</span>
          ),
        )}
      </span>
    </span>
  );
}
