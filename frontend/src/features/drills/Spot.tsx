import { useEffect, useState } from "react";
import { useSpot } from "@/api/hooks";
import type { SpotItem, Target } from "@/api/types";
import { AudioButton } from "@/components/ui/AudioButton";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/EmptyState";
import { LangDot, TINT, TXT } from "@/components/ui/LangDot";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAudio } from "@/hooks/useAudio";
import { useHotkeys } from "@/hooks/useHotkeys";
import { cn } from "@/lib/cn";
import { DrillShell, LANG_NAME } from "./DrillShell";

function Giveaway({ it }: { it: SpotItem }) {
  const s = it.tellSpan;
  if (!s) return <>{it.text}</>;
  return (
    <>
      {it.text.slice(0, s.start)}
      <mark className={cn("rounded-[3px] px-px", TINT[it.lang], TXT[it.lang])}>{it.text.slice(s.start, s.end)}</mark>
      {it.text.slice(s.end)}
    </>
  );
}

export function Spot({ nav }: { nav: (t: string) => void }) {
  const q = useSpot(10);
  const audio = useAudio();
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<Target | null>(null);
  const [score, setScore] = useState(0);
  const items = q.data?.items ?? [];
  const it = items[i];
  useEffect(() => { if (it) void audio.play(`x:${it.exampleId}:${it.lang}`, { lang: it.lang, text: it.text, auto: true, kind: "sentence" }); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [it?.exampleId]);
  const choose = (l: Target) => { if (ans || !it) return; setAns(l); if (l === it.lang) setScore((s) => s + 1); };
  useHotkeys({ 1: () => choose("es"), 2: () => choose("ca"), 3: () => choose("it"), Enter: () => ans && (setAns(null), setI((n) => n + 1)) });
  if (q.isError) return <ErrorState onRetry={() => void q.refetch()} />;
  return (
    <DrillShell total={items.length} idx={i} score={score} onClose={() => nav("/drills")} done={!!q.data && i >= items.length} again={() => { setI(0); setScore(0); setAns(null); void q.refetch(); }}>
      {!it ? <Skeleton className="h-64" /> : (
        <>
          <div className="my-6 flex justify-center"><AudioButton audioRef={`x:${it.exampleId}:${it.lang}`} lang={it.lang} text={it.text} label="clip" size="xl" kind="sentence" /></div>
          <div className="grid gap-2">
            {(["es", "ca", "it"] as const).map((l, n) => (
              <button key={l} onClick={() => choose(l)} className={cn("flex h-16 items-center gap-3 rounded-md border border-border-strong px-4 text-left font-semibold", ans && l === it.lang ? "border-olive bg-olive-tint" : ans === l ? "bg-surface-2 text-ink-2" : "bg-surface hover:bg-surface-2")}>
                <LangDot lang={l} size={10} /><span className="font-normal text-ink-2">{LANG_NAME[l]}</span><span aria-hidden className="keyhint ml-auto font-mono text-xs text-muted">{n + 1}</span>
              </button>
            ))}
          </div>
          {ans && (<div className="mt-5 space-y-3"><p lang={it.lang} className="word text-xl"><Giveaway it={it} /></p><p className="rounded-md bg-sea-tint p-3 text-sm text-sea-text">{it.tell}</p><Button className="w-full" onClick={() => { setAns(null); setI(i + 1); }}>Continue</Button></div>)}
        </>
      )}
    </DrillShell>
  );
}
