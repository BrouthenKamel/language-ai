import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton", className)} />;
}
/** Renders children only after `ms` so fast loads never flash a skeleton. */
export function Delayed({ ms = 150, children }: { ms?: number; children: React.ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setOn(true), ms);
    return () => window.clearTimeout(t);
  }, [ms]);
  return on ? <>{children}</> : <div style={{ minHeight: 1 }} />;
}
