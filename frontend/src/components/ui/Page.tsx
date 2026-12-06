import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Page({ children, wide, className }: { children: ReactNode; wide?: boolean; className?: string }) {
  return <div className={cn("mx-auto px-5 pt-4 lg:px-8 lg:pt-6", wide ? "max-w-[1080px]" : "max-w-[720px]", className)}>{children}</div>;
}
export function PageHead({ overline, title, sub, right }: { overline?: ReactNode; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-6 flex items-end gap-4">
      <div className="min-w-0 flex-1">
        {overline && <div className="mb-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase">{overline}</div>}
        <h1 className="word text-[28px] leading-[34px] font-[550] tracking-[-0.015em] lg:text-[34px] lg:leading-10" style={{ fontVariationSettings: '"opsz" 48, "SOFT" 30' }}>{title}</h1>
        {sub && <p className="mt-2 text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}
export function Overline({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn("mb-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase", className)}>{children}</h2>;
}
