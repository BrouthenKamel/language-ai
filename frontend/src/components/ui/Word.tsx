import type { ElementType } from "react";
import type { Lang } from "@/api/types";
import { cn } from "@/lib/cn";

/** A target/known word with its article at 60% opacity and correct lang/dir attributes. */
export function Word({
  lang, lemma, article, as: Tag = "span", className, vocalized, mark,
}: { lang: Lang; lemma: string; article?: string | null; as?: ElementType; className?: string; vocalized?: string | null; mark?: { len: number; on: boolean; anchor?: string } }) {
  const ar = lang === "ar";
  return (
    <Tag lang={lang} dir={ar ? "rtl" : undefined} className={cn(ar ? "font-arabic" : "word", className)}>
      {article && !ar && (
        <>
          <span className="opacity-60">{article}</span>
          {article.endsWith("'") ? "" : " "}
        </>
      )}
      {ar ? vocalized || lemma : mark ? (
        <>
          <span className="loan-hl" data-on={mark.on} {...(mark.anchor ? { "data-anchor": mark.anchor } : {})}>{lemma.slice(0, mark.len)}</span>
          {lemma.slice(mark.len)}
        </>
      ) : lemma}
    </Tag>
  );
}
