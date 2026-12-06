import type { Rating } from "@/api/types";
import { cn } from "@/lib/cn";

const R: { r: Rating; label: string; cls: string }[] = [
  { r: 1, label: "Again", cls: "text-danger bg-surface" },
  { r: 2, label: "Hard", cls: "text-warn bg-surface" },
  { r: 3, label: "Good", cls: "text-olive-text bg-olive-tint" },
  { r: 4, label: "Easy", cls: "text-sea-text bg-surface" },
];
export function fmtInterval(sec: number): string {
  if (sec < 60) return "<1m";
  if (sec < 3600) return `${Math.round(sec / 60)}m`;
  if (sec < 86400) return `${Math.round(sec / 3600)}h`;
  return `${Math.round(sec / 86400)}d`;
}

export function RatingBar({ onRate, suggested, intervals }: { onRate: (r: Rating) => void; suggested?: Rating; intervals?: Partial<Record<Rating, number>> }) {
  return (
    <div>
    <p className="mb-2 text-center text-sm text-muted">How well did you recall it? The time shows when it returns.</p>
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Rate your recall">
      {R.map((x) => (
        <button
          key={x.r}
          onClick={() => onRate(x.r)}
          className={cn("flex h-14 flex-col gap-px items-center justify-center rounded-md border border-border-strong text-[15px] font-semibold transition active:scale-[0.97]", x.cls, suggested === x.r && "ring-2 ring-ink ring-offset-2 ring-offset-paper")}
        >
          {x.label}
          {intervals?.[x.r] !== undefined ? <span className="tnum text-xs font-normal text-muted">{fmtInterval(intervals[x.r] ?? 0)}</span> : null}
          <span className="keyhint font-mono text-[11px] font-medium text-muted">{x.r}</span>
        </button>
      ))}
    </div>
    <p className="mt-2 text-center text-xs text-muted">Again: forgot · Hard: with effort · Good: recalled · Easy: instantly</p>
    </div>
  );
}
