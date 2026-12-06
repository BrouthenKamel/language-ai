import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

export function ProgressRing({
  pct, size = 40, color = "var(--olive)", label, children, className,
}: { pct: number; size?: number; color?: string; label: string; children?: React.ReactNode; className?: string }) {
  const sw = Math.max(2, size / 10);
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  const [v, setV] = useState(0);
  useEffect(() => {
    const t = requestAnimationFrame(() => setV(pct));
    return () => cancelAnimationFrame(t);
  }, [pct]);
  return (
    <div role="img" aria-label={label} className={cn("relative inline-grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={sw} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, v) / 100)}
          style={{ transition: "stroke-dashoffset var(--dur-4) var(--ease-out)" }}
        />
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  );
}
