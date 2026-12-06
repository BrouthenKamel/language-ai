import { TriangleAlert } from "lucide-react";
import type { Lang, LinkType, Target } from "@/api/types";
import { InfoChip } from "@/components/ui/Chip";
import { DiffWord } from "@/components/ui/DiffWord";
import { Word } from "@/components/ui/Word";
import { diffForms, similarity } from "@/lib/diff";
import { cn } from "@/lib/cn";
import { LINK_LABEL } from "@/lib/parallel";

interface FormBits {
  lemma: string;
  article: string | null;
  vocalized?: string | null;
}

/**
 * One form in the parallel view. Romance forms are letter-diffed against the anchor form (targets through
 * DiffWord, French with a neutral highlight); English and Arabic render plain, Arabic RTL in the Arabic face.
 */
export function ContrastWord({
  lang, form, anchorLang, anchorForm, vocalized = true, compact, className,
}: { lang: Lang; form: FormBits; anchorLang: Lang | null; anchorForm?: FormBits; vocalized?: boolean; compact?: boolean; className?: string }) {
  if (lang === "ar") {
    return <Word lang="ar" lemma={form.lemma} vocalized={vocalized ? form.vocalized : null} className={cn("block", compact ? "text-[20px] leading-8" : "text-[28px] leading-[44px]")} />;
  }
  const diffable = anchorForm && anchorLang && lang !== anchorLang && ["fr", "es", "ca", "it"].includes(lang) && ["fr", "es", "ca", "it"].includes(anchorLang);
  if (!diffable) return <Word lang={lang} lemma={form.lemma} article={form.article} className={className} />;
  if (lang === "fr") {
    const art = form.article ? <><span className="opacity-60">{form.article}</span>{form.article.endsWith("'") ? "" : " "}</> : null;
    if (similarity(form.lemma, anchorForm.lemma) < 0.4) return <span lang="fr" className={cn("word", className)}>{art}{form.lemma}</span>;
    return (
      <span lang="fr" className={cn("word", className)}>
        {art}
        {diffForms(form.lemma, anchorForm.lemma).map((s, i) => (s.op === "diff" ? <span key={i} className="rounded-[3px] bg-surface-3 px-px text-ink">{s.text}</span> : <span key={i}>{s.text}</span>))}
      </span>
    );
  }
  return <DiffWord lang={lang as Target} lemma={form.lemma} article={form.article} reference={anchorForm.lemma} showChip={false} className={className} />;
}

const TONE: Record<LinkType, "olive" | "sea" | "danger" | "saffron" | "muted"> = {
  cognate: "olive", partial_cognate: "olive", loan: "sea", false_friend: "danger", calque: "saffron", divergent: "saffron",
};

export function LinkBadge({ type, className }: { type: LinkType; className?: string }) {
  return (
    <InfoChip tone={TONE[type]} className={cn("h-5 text-[11px]", className)}>
      {type === "false_friend" && <TriangleAlert size={11} aria-hidden />}
      {LINK_LABEL[type]}
    </InfoChip>
  );
}
