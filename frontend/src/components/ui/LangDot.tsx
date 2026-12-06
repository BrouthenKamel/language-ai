import type { Lang } from "@/api/types";
import { cn } from "@/lib/cn";
import { Flag } from "./Flag";

const BG: Record<string, string> = { es: "bg-lang-es", ca: "bg-lang-ca", it: "bg-lang-it" };
export const TXT: Record<string, string> = { es: "text-lang-es", ca: "text-lang-ca", it: "text-lang-it" };
export const TINT: Record<string, string> = { es: "bg-lang-es-tint", ca: "bg-lang-ca-tint", it: "bg-lang-it-tint" };
export const isTarget = (l: Lang) => l === "es" || l === "ca" || l === "it";

/**
 * variant "auto" (default): flag for the three target languages, hollow dot for known ones (kept quiet).
 * "flag": flag for every language (ع badge for Arabic). "dot": the original coloured dot.
 */
export function LangDot({ lang, code = true, size = 8, className, variant = "auto" }: { lang: Lang; code?: boolean; size?: 6 | 8 | 10; className?: string; variant?: "auto" | "flag" | "dot" }) {
  const t = isTarget(lang);
  const flag = variant === "flag" || (variant === "auto" && t);
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      {flag ? (
        <Flag lang={lang} size={size === 10 ? 18 : 14} />
      ) : (
        <span
          aria-hidden
          style={{ width: size, height: size }}
          className={cn("inline-block shrink-0 rounded-full", t ? BG[lang] : "border-[1.5px] border-lang-known")}
        />
      )}
      {code && (
        <span className={cn("text-xs font-semibold tracking-[0.06em] uppercase", t ? TXT[lang] : "text-lang-known")}>{lang}</span>
      )}
    </span>
  );
}
