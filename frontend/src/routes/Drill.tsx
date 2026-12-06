import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Check, X } from "lucide-react";
import { useDecoder, useMinefield, useSpot } from "@/api/hooks";
import type { Target } from "@/api/types";
import { AudioButton } from "@/components/ui/AudioButton";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { LangDot } from "@/components/ui/LangDot";
import { Skeleton } from "@/components/ui/Skeleton";
import { FalseFriendCallout } from "@/features/concept/FalseFriendCallout";
import { FocusHeader } from "@/features/study/FocusHeader";
import { useFocus } from "@/hooks/useFocus";
import { useHotkeys } from "@/hooks/useHotkeys";
import { InfoChip } from "@/components/ui/Chip";
import { cn } from "@/lib/cn";
import { useAudio } from "@/hooks/useAudio";

interface Shell { total: number; idx: number; score: number; onClose: () => void; children: React.ReactNode; done: boolean; again: () => void }
function DrillShell({ total, idx, score, onClose, children, done, again }: Shell) {
  return (
    <div className="min-h-dvh">
      <FocusHeader onClose={onClose} pct={total ? (Math.min(idx, total) / total) * 100 : 0} right={<span className="tnum text-sm text-muted">{Math.min(idx + 1, total)} / {total}</span>} />
      <div className="mx-auto max-w-[560px] px-5 pt-6 pb-10">
        {done ? (
          <div className="text-center"><h1 className="word text-[34px] font-[550]">{score} / {total}</h1><p className="mt-1 mb-6 text-muted">Right on the first try.</p><div className="flex gap-2"><Button size="lg" variant="secondary" className="flex-1" onClick={onClose}>Done</Button><Button size="lg" className="flex-1" onClick={again}>Again</Button></div></div>
        ) : children}
      </div>
    </div>
  );
}

function Decoder({ lang, nav }: { lang: Target; nav: (t: string) => void }) {
  const q = useDecoder(lang, 10);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const items = q.data?.items ?? [];
  const it = items[i];
  const choose = (o: string) => { if (pick || !it) return; setPick(o); if (o === it.answer) setScore((s) => s + 1); };
  useHotkeys({ 1: () => it && choose(it.options[0]!), 2: () => it && choose(it.options[1]!), 3: () => it && choose(it.options[2]!), 4: () => it && choose(it.options[3]!), Enter: () => pick && (setPick(null), setI((n) => n + 1)) });
  if (q.isError) return <ErrorState onRetry={() => void q.refetch()} />;
  return (
    <DrillShell total={items.length} idx={i} score={score} onClose={() => nav("/drills")} done={!!q.data && i >= items.length} again={() => { setI(0); setScore(0); void q.refetch(); }}>
      {!it ? <Skeleton className="h-64" /> : (
        <>
          <InfoChip tone="sea" className="font-mono">{it.ruleTitle}</InfoChip>
          <div className="my-6 text-center"><div className="flex items-center justify-center gap-2"><LangDot lang={it.fromLang} /><span lang={it.fromLang} className="word text-[32px]">{it.source}</span></div><p className="mt-1 text-muted">{it.glossEn} · In {lang === "es" ? "Spanish" : lang === "ca" ? "Catalan" : "Italian"}?</p></div>
          <div className="grid grid-cols-2 gap-3">
            {it.options.map((o, n) => {
              const right = pick && o === it.answer;
              const wrong = pick === o && o !== it.answer;
              return <button key={o} onClick={() => choose(o)} className={cn("word h-[52px] rounded-md border border-border-strong text-xl transition", right ? "border-olive bg-olive-tint" : wrong ? "bg-surface-2 text-muted line-through" : "bg-surface hover:bg-surface-2")}><span className="keyhint mr-2 font-mono text-xs text-muted">{n + 1}</span><span lang={lang}>{o}</span></button>;
            })}
          </div>
          {pick && (<div className="mt-5 rounded-lg bg-surface-2 p-4 text-sm text-ink-2"><p dangerouslySetInnerHTML={{ __html: it.explanationMd.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>") }} /><Button className="mt-3 w-full" onClick={() => { setPick(null); setI(i + 1); }}>Continue</Button></div>)}
        </>
      )}
    </DrillShell>
  );
}

function Minefield({ lang, nav }: { lang: Target; nav: (t: string) => void }) {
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
    <DrillShell total={items.length} idx={i} score={score} onClose={() => nav("/drills")} done={!!q.data && i >= items.length} again={() => { setI(0); setScore(0); void q.refetch(); }}>
      {!it ? <Skeleton className="h-64" /> : (
        <>
          <p lang={it.falseFriend.lang} className="word my-8 text-[22px] leading-8">{it.sentence}</p>
          <p className="mb-3 text-center text-muted">Is this right?</p>
          <div className="grid grid-cols-2 gap-3"><Button size="lg" variant="secondary" onClick={() => choose(false)}><Check size={18} />Correct</Button><Button size="lg" variant="secondary" onClick={() => choose(true)}><X size={18} />Trap</Button></div>
          {ans !== null && (<div className="mt-5 space-y-3"><FalseFriendCallout ff={it.falseFriend} /><Button className="w-full" onClick={() => { setAns(null); setI(i + 1); }}>Continue</Button></div>)}
        </>
      )}
    </DrillShell>
  );
}

function Spot({ nav }: { nav: (t: string) => void }) {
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
    <DrillShell total={items.length} idx={i} score={score} onClose={() => nav("/drills")} done={!!q.data && i >= items.length} again={() => { setI(0); setScore(0); void q.refetch(); }}>
      {!it ? <Skeleton className="h-64" /> : (
        <>
          <div className="my-6 flex justify-center"><AudioButton audioRef={`x:${it.exampleId}:${it.lang}`} lang={it.lang} text={it.text} label="clip" size="xl" kind="sentence" /></div>
          <div className="grid gap-2">{(["es", "ca", "it"] as const).map((l, n) => <button key={l} onClick={() => choose(l)} className={cn("flex h-16 items-center gap-3 rounded-md border border-border-strong px-4 text-left font-semibold", ans && l === it.lang ? "border-olive bg-olive-tint" : ans === l ? "bg-surface-2 text-muted" : "bg-surface hover:bg-surface-2")}><LangDot lang={l} size={10} /><span>{l.toUpperCase()}</span><span className="font-normal text-muted">{{ es: "Spanish", ca: "Catalan", it: "Italian" }[l]}</span><span className="keyhint ml-auto font-mono text-xs text-muted">{n + 1}</span></button>)}</div>
          {ans && (<div className="mt-5 space-y-3"><p lang={it.lang} className="word text-xl">{it.text}</p><p className="rounded-md bg-sea-tint p-3 text-sm text-sea-text">{it.tell}</p><Button className="w-full" onClick={() => { setAns(null); setI(i + 1); }}>Continue</Button></div>)}
        </>
      )}
    </DrillShell>
  );
}

export default function Drill() {
  const { kind } = useParams();
  const { focus } = useFocus();
  const nav = useNavigate();
  if (kind === "decoder") return <Decoder lang={focus} nav={nav} />;
  if (kind === "minefield") return <Minefield lang={focus} nav={nav} />;
  if (kind === "spot") return <Spot nav={nav} />;
  return <EmptyState title="Unknown drill" />;
}
