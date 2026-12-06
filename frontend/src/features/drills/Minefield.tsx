import { useState } from "react";
import { Check, X } from "lucide-react";
import { useMinefield } from "@/api/hooks";
import type { MinefieldItem, Target } from "@/api/types";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { FalseFriendCallout } from "@/features/concept/FalseFriendCallout";
import { useHotkeys } from "@/hooks/useHotkeys";
import { DrillShell } from "./DrillShell";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The sentence with the suspect word underlined (1px dotted, --border-strong). */
function Suspect({ it }: { it: MinefieldItem }) {
  const w = it.isTrap ? it.falseFriend.word : it.falseFriend.sayInstead;
  const m = new RegExp(`(^|[^\\p{L}])(${esc(w)})(?![\\p{L}])`, "iu").exec(it.sentence);
  if (!m) return <>{it.sentence}</>;
  const start = m.index + (m[1]?.length ?? 0);
  return (
    <>
      {it.sentence.slice(0, start)}
      <span className="border-b border-dotted border-border-strong">{it.sentence.slice(start, start + w.length)}</span>
      {it.sentence.slice(start + w.length)}
    </>
  );
}

function headline(it: MinefieldItem, said: boolean): string {
  if (it.isTrap) return said ? "Good catch. It's a trap." : "That one's a trap.";
  return said ? "Not a trap. That sentence is fine." : "Right, nothing wrong there.";
}

export function Minefield({ lang, nav }: { lang: Target; nav: (t: string) => void }) {
  const q = useMinefield(lang, 10);
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const items = q.data?.items ?? [];
  const it = items[i];
  const choose = (trap: boolean) => { if (ans !== null || !it) return; setAns(trap); if (trap === it.isTrap) setScore((s) => s + 1); };
  useHotkeys({ y: () => choose(false), n: () => choose(true), Enter: () => ans !== null && (setAns(null), setI((n) => n + 1)) });
  if (q.isError) return <ErrorState onRetry={() => void q.refetch()} />;
  return (
    <DrillShell total={items.length} idx={i} score={score} onClose={() => nav("/drills")} done={!!q.data && i >= items.length} again={() => { setI(0); setScore(0); setAns(null); void q.refetch(); }}>
      {!it ? <Skeleton className="h-64" /> : (
        <>
          <p lang={it.falseFriend.lang} className="word my-8 text-[22px] leading-8">{ans !== null ? <Suspect it={it} /> : it.sentence}</p>
          <p className="mb-3 text-center text-muted">Is this right?</p>
          <div className="grid grid-cols-2 gap-3"><Button size="lg" variant="secondary" onClick={() => choose(false)}><Check size={18} />Correct</Button><Button size="lg" variant="secondary" onClick={() => choose(true)}><X size={18} />Trap</Button></div>
          {ans !== null && (
            <div className="mt-5 space-y-3">
              <p role="status" className="rounded-md bg-surface-2 px-4 py-3 text-[17px] font-semibold">{headline(it, ans)}</p>
              <FalseFriendCallout ff={it.falseFriend} />
              <Button className="w-full" onClick={() => { setAns(null); setI(i + 1); }}>Continue</Button>
            </div>
          )}
        </>
      )}
    </DrillShell>
  );
}
