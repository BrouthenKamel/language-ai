import type { Rating } from "@/api/types";
import { cn } from "@/lib/cn";

const R: { r: Rating; label: string; cls: string }[] = [
  { r: 1, label: "Again", cls: "text-danger bg-surface" },
  { r: 2, label: "Hard", cls: "text-warn bg-surface" },
  { r: 3, label: "Good", cls: "text-olive-text bg-olive-tint" },
  { r: 4, label: "Easy", cls: "text-sea-text bg-surface" },
];
export function RatingBar({ onRate, suggested }: { onRate: (r: Rating) => void; suggested?: Rating }) {
  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Rate your recall">
      {R.map((x) => (
        <button
          key={x.r}
          onClick={() => onRate(x.r)}
          className={cn("flex h-14 flex-col items-center justify-center rounded-md border border-border-strong text-[15px] font-semibold transition active:scale-[0.97]", x.cls, suggested === x.r && "ring-2 ring-ink ring-offset-2 ring-offset-paper")}
        >
          {x.label}
          <span className="keyhint font-mono text-[11px] font-medium text-muted">{x.r}</span>
        </button>
      ))}
    </div>
  );
}
