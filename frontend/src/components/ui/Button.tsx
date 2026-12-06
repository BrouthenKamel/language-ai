import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";
interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}
const V: Record<Variant, string> = {
  primary: "bg-accent-fill text-accent-on hover:[background:color-mix(in_oklab,var(--accent-fill),black_6%)]",
  secondary: "bg-surface text-ink border border-border-strong hover:bg-surface-2",
  ghost: "text-ink-2 hover:bg-surface-2",
  danger: "text-danger hover:bg-danger-tint",
};
const S: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5",
  md: "h-10 px-4 text-[15px] gap-2",
  lg: "h-[52px] px-5 text-[15px] gap-2",
};
export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "primary", size = "md", loading, className, children, disabled, ...p },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      {...p}
      className={cn(
        "relative inline-flex select-none items-center justify-center rounded-md font-semibold whitespace-nowrap transition duration-[120ms] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40",
        V[variant],
        S[size],
        className,
      )}
    >
      <span className={cn("inline-flex items-center gap-2", loading && "opacity-0")}>{children}</span>
      {loading && (
        <span className="absolute size-4 rounded-full border-2 border-current border-t-transparent" style={{ animation: "spin 700ms linear infinite" }} />
      )}
    </button>
  );
});
