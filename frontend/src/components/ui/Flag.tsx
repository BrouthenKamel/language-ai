import { useId } from "react";
import type { Lang } from "@/api/types";
import { cn } from "@/lib/cn";

export type FlagSize = 14 | 18 | 24;

/** Flags are 3:2; `size` is the width in px. Inline SVG (flag emoji do not render on Windows). */
const W = 24;
const H = 16;

function Art({ lang }: { lang: Lang }) {
  switch (lang) {
    case "es":
      return (<><rect width={W} height={H} fill="#C60B1E" /><rect y="4" width={W} height="8" fill="#FFC400" /></>);
    case "ca": {
      // Senyera: 9 stripes, 5 yellow + 4 red
      const h = H / 9;
      return (<><rect width={W} height={H} fill="#FCDD09" />{[1, 3, 5, 7].map((i) => <rect key={i} y={i * h} width={W} height={h} fill="#DA121A" />)}</>);
    }
    case "it":
      return (<><rect width="8" height={H} fill="#009246" /><rect x="8" width="8" height={H} fill="#F4F5F0" /><rect x="16" width="8" height={H} fill="#CE2B37" /></>);
    case "fr":
      return (<><rect width="8" height={H} fill="#0055A4" /><rect x="8" width="8" height={H} fill="#F4F5F0" /><rect x="16" width="8" height={H} fill="#EF4135" /></>);
    case "en":
      return (
        <g>
          <rect width={W} height={H} fill="#1F3A7A" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#F4F5F0" strokeWidth="3.2" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.1" />
          <path d="M12 0V16M0 8H24" stroke="#F4F5F0" strokeWidth="5.2" />
          <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
        </g>
      );
    default:
      return null;
  }
}

/**
 * Language flag. Arabic (MSA) is not a country, so it renders a neutral badge with the letter ع
 * in the known-language colour instead.
 */
export function Flag({ lang, size = 18, label, className }: { lang: Lang; size?: FlagSize | number; label?: string; className?: string }) {
  const id = useId();
  const clip = `flag-${id.replace(/:/g, "")}`;
  const h = Math.round((size * H) / W);
  const a11y = label ? { role: "img" as const, "aria-label": label } : { "aria-hidden": true as const };
  if (lang === "ar") {
    return (
      <span
        {...a11y}
        style={{ width: size, height: h, fontSize: Math.max(9, Math.round(h * 0.82)) }}
        className={cn("inline-flex shrink-0 items-center justify-center rounded-[3px] border border-lang-known bg-surface-2 leading-none font-semibold text-lang-known select-none", className)}
      >
        <span lang="ar" className="-translate-y-px">ع</span>
      </span>
    );
  }
  return (
    <svg
      {...a11y}
      width={size}
      height={h}
      viewBox={`0 0 ${W} ${H}`}
      className={cn("inline-block shrink-0 rounded-[3px] shadow-[0_0_0_1px_rgb(0_0_0/0.12)]", className)}
    >
      <defs><clipPath id={clip}><rect width={W} height={H} rx="2" /></clipPath></defs>
      <g clipPath={`url(#${clip})`}><Art lang={lang} /></g>
    </svg>
  );
}
