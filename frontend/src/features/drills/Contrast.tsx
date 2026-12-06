import { useState } from "react";
import { GitFork } from "lucide-react";
import { Link } from "react-router";
import { useContrast } from "@/api/hooks";
import type { Target } from "@/api/types";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { LangDot } from "@/components/ui/LangDot";
import { Skeleton } from "@/components/ui/Skeleton";
import { FocusHeader } from "@/features/study/FocusHeader";
import { useHotkeys } from "@/hooks/useHotkeys";
import { cn } from "@/lib/cn";
import { DrillShell, LANG_NAME } from "./DrillShell";

export function Contrast({ lang, nav }: { lang: Target; nav: (t: string) => void }) {
  const q = useContrast(lang, 10);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<Target | null>(null);
  const [score, setScore] = useState(0);
  const items = q.data?.items ?? [];
  const it = items[i];
  const choose = (n: number) => {
    const o = it?.options[n];
    if (!it || !o || pick) return;
    setPick(o.lang);
    if (o.lang === it.answerLang) setScore((s) => s + 1);
  };
  useHotkeys({ 1: () => choose(0), 2: () => choose(1), Enter: () => pick && (setPick(null), setI((n) => n + 1)) });
  if (q.isError) return <ErrorState onRetry={() => void q.refetch()} />;
  if (q.data && !q.data.unlocked)
    return (
      <div className="min-h-dvh">
        <FocusHeader onClose={() => nav("/drills")} />
        <EmptyState title="Unlocks after your first sibling mix-up." body="When you type a real word from a sibling language, Pont turns it into a contrast card." action={<Link to="/drills"><Button variant="secondary">Back to drills</Button></Link>} />
      </div>
    );
  return (
    <DrillShell total={items.length} idx={i} score={score} onClose={() => nav("/drills")} done={!!q.data && i >= items.length} again={() => { setI(0); setScore(0); setPick(null); void q.refetch(); }}>
      {!it ? <Skeleton className="h-64" /> : (
        <>
          <div className="mb-8 text-center">
            <h1 lang="en" className="text-xl font-semibold">{it.emoji} {it.glossEn}</h1>
            <p className="mt-1 text-muted">Which is {LANG_NAME[it.answerLang]}?</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {it.options.map((o, n) => {
              const right = pick && o.lang === it.answerLang;
              const wrong = pick === o.lang && o.lang !== it.answerLang;
              return (
                <button
                  key={o.lang} onClick={() => choose(n)} style={pick ? { borderLeft: `2px solid var(--lang-${o.lang})` } : undefined}
                  className={cn("word flex h-14 flex-col items-center justify-center rounded-md border border-border-strong text-[22px] transition", right ? "border-olive bg-olive-tint" : wrong ? "bg-surface-2 text-ink-2" : "bg-surface hover:bg-surface-2")}
                >
                  <span aria-hidden className="sr-only">{n + 1}</span>
                  <span lang={o.lang}>{o.display}</span>
                </button>
              );
            })}
          </div>
          {pick && (
            <div className="mt-5 space-y-3 rounded-lg bg-surface-2 p-4">
              <div className="flex gap-4">
                {it.options.map((o) => <span key={o.lang} className="flex items-center gap-1.5"><LangDot lang={o.lang} /><span className="text-sm text-ink-2">{LANG_NAME[o.lang]}</span></span>)}
              </div>
              {it.note && <p className="flex items-start gap-1.5 text-sm text-sea-text"><GitFork size={14} className="mt-0.5 shrink-0" />{it.note}</p>}
              <Button className="w-full" onClick={() => { setPick(null); setI(i + 1); }}>Continue</Button>
            </div>
          )}
        </>
      )}
    </DrillShell>
  );
}
