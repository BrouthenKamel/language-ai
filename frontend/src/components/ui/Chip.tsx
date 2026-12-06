import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes, ReactNode } from "react";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  on?: boolean;
  children: ReactNode;
}
/** Toggle filter chip. */
export function FilterChip({ on, className, children, ...p }: Props) {
  return (
    <button
      aria-pressed={on}
      {...p}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[6px] px-2.5 text-[13px] font-medium transition duration-[120ms]",
        on ? "bg-ink text-paper" : "bg-surface-2 text-ink-2 hover:bg-surface-3",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function InfoChip({ tone = "sea", children, className }: { tone?: "sea" | "saffron" | "olive" | "danger" | "accent" | "muted"; children: ReactNode; className?: string }) {
  const t = {
    sea: "bg-sea-tint text-sea-text",
    saffron: "bg-saffron-tint text-saffron-text",
    olive: "bg-olive-tint text-olive-text",
    danger: "bg-danger-tint text-danger",
    accent: "bg-accent-tint text-accent-text",
    muted: "bg-surface-2 text-muted",
  }[tone];
  return <span className={cn("inline-flex h-6 items-center gap-1 rounded-[6px] px-2 text-xs font-medium", t, className)}>{children}</span>;
}
