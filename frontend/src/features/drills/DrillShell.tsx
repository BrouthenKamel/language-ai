import { Button } from "@/components/ui/Button";
import { FocusHeader } from "@/features/study/FocusHeader";

export function DrillShell({ total, idx, score, onClose, children, done, again, extra }: {
  total: number; idx: number; score: number; onClose: () => void; children: React.ReactNode; done: boolean; again: () => void; extra?: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <FocusHeader onClose={onClose} pct={total ? (Math.min(idx, total) / total) * 100 : 0} right={<span className="tnum text-sm text-muted">{Math.min(idx + 1, total)} / {total}</span>} />
      <div className="mx-auto max-w-[560px] px-5 pt-6 pb-10">
        {done ? (
          <div className="text-center">
            <h1 className="word text-[34px] font-[550]">{score} / {total}</h1>
            <p className="mt-1 mb-6 text-muted">Right on the first try.</p>
            {extra}
            <div className="flex gap-2"><Button size="lg" variant="secondary" className="flex-1" onClick={onClose}>Done</Button><Button size="lg" className="flex-1" onClick={again}>Again</Button></div>
          </div>
        ) : children}
      </div>
    </div>
  );
}

export const LANG_NAME = { es: "Spanish", ca: "Catalan", it: "Italian" } as const;
