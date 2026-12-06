import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useDecoder } from "@/api/hooks";
import type { DecoderItem, Target } from "@/api/types";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/EmptyState";
import { LangDot } from "@/components/ui/LangDot";
import { Skeleton } from "@/components/ui/Skeleton";
import { useHotkeys } from "@/hooks/useHotkeys";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/plural";
import { DrillShell, LANG_NAME } from "./DrillShell";

const STREAK = 3;

/** "réclama|tion → reclama|ción": changed tails in --sea-text. */
function RuleSplit({ it }: { it: DecoderItem }) {
  const s = it.split;
  if (!s) return null;
  return (
    <p className="font-mono text-[15px] whitespace-nowrap" aria-label={`${s.sourceStem}${s.sourceTail} becomes ${s.answerStem}${s.answerTail}`}>
      <span aria-hidden>
        {s.sourceStem}<span className="text-sea-text">{s.sourceTail}</span> <span className="text-faint">→</span> {s.answerStem}<span className="text-sea-text">{s.answerTail}</span>
      </span>
    </p>
  );
}

const firstSentences = (md: string, n: number) =>
  (md.replace(/\*\*(.+?)\*\*/g, "$1").match(/[^.!?]+[.!?]+/g) ?? [md]).slice(0, n).join(" ").trim();

/** Rolls 0 -> n over 600ms (instant when reduced motion). */
function Roll({ n, reduce }: { n: number; reduce: boolean | null }) {
  const [v, setV] = useState(reduce ? n : 0);
  useEffect(() => {
    if (reduce) return setV(n);
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 600);
      setV(Math.round(n * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n, reduce]);
  return <span className="tnum">{v}</span>;
}

/** The rule chip; expands in place into "you've cracked it" on the third correct answer. */
function RuleChip({ it, cracked, reduce }: { it: DecoderItem; cracked: boolean; reduce: boolean | null }) {
  const body = (
    <>
      <span className="font-mono whitespace-nowrap">{it.ruleTitle}</span>
      {cracked && (
        <motion.span initial={{ opacity: reduce ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ duration: reduce ? 0 : 0.2, delay: reduce ? 0 : 0.12 }} className="flex flex-wrap items-center gap-x-1.5 whitespace-nowrap">
          <span aria-hidden className="text-faint">·</span>
          <span className="font-semibold text-olive-text">you&apos;ve cracked it</span>
          <span aria-hidden className="text-faint">·</span>
          <span><Roll n={it.unlockCount ?? 0} reduce={reduce} /> more {(it.unlockCount ?? 0) === 1 ? "word" : "words"} unlocked</span>
        </motion.span>
      )}
    </>
  );
  const cls = cn("inline-flex max-w-full items-center gap-1.5 overflow-hidden rounded-[6px] px-2.5 text-xs font-medium", cracked ? "min-h-7 flex-wrap bg-olive-tint py-1 text-ink" : "h-7 bg-sea-tint text-sea-text");
  return (
    <motion.div layout={!reduce} transition={{ duration: reduce ? 0 : 0.32, ease: [0.65, 0, 0.35, 1] }} className="inline-block max-w-full" style={{ borderRadius: 6 }}>
      {cracked ? <Link to={`/lab/rules/${it.ruleId}`} className={cls}>{body}</Link> : <span className={cls}>{body}</span>}
    </motion.div>
  );
}

export function Decoder({ lang, nav }: { lang: Target; nav: (t: string) => void }) {
  const q = useDecoder(lang, 10);
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const streak = useRef<{ rule: string; n: number }>({ rule: "", n: 0 });
  const done = useRef(new Set<string>());
  const [cracked, setCracked] = useState<string | null>(null);
  const [crackedList, setCrackedList] = useState<DecoderItem[]>([]);
  const [live, setLive] = useState("");
  const items = q.data?.items ?? [];
  const it = items[i];

  const choose = (o: string) => {
    if (pick || !it) return;
    setPick(o);
    const ok = o === it.answer;
    if (ok) setScore((s) => s + 1);
    const s = streak.current;
    streak.current = ok ? { rule: it.ruleId, n: s.rule === it.ruleId ? s.n + 1 : 1 } : { rule: it.ruleId, n: 0 };
    if (ok && streak.current.n >= STREAK && !done.current.has(it.ruleId)) {
      done.current.add(it.ruleId);
      window.setTimeout(() => {
        setCracked(it.ruleId);
        setCrackedList((l) => [...l, it]);
        setLive(`Rule cracked: ${it.unlockCount ?? 0} more words unlocked.`);
        window.setTimeout(() => setCracked(null), reduce ? 2200 : 2600);
      }, reduce ? 0 : 300);
    }
  };
  const next = () => {
    setPick(null);
    setI((n) => n + 1);
  };
  useHotkeys({ 1: () => it && choose(it.options[0]!), 2: () => it && choose(it.options[1]!), 3: () => it && choose(it.options[2]!), 4: () => it && choose(it.options[3]!), Enter: () => pick && next() });
  if (q.isError) return <ErrorState onRetry={() => void q.refetch()} />;
  const reset = () => { setI(0); setScore(0); setPick(null); setCrackedList([]); done.current.clear(); streak.current = { rule: "", n: 0 }; void q.refetch(); };
  const end = crackedList.length > 0 && (
    <div className="mb-6 space-y-2 text-left">
      <h2 className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">Rules cracked</h2>
      {crackedList.map((c) => (
        <div key={c.ruleId} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3">
          <span className="font-mono text-xs font-medium whitespace-nowrap text-sea-text">{c.ruleTitle}</span>
          <Link to={`/lab/rules/${c.ruleId}`} className="text-sm font-semibold text-accent-text hover:underline">Decode 10 more</Link>
        </div>
      ))}
    </div>
  );
  return (
    <DrillShell total={items.length} idx={i} score={score} onClose={() => nav("/drills")} done={!!q.data && i >= items.length} again={reset} extra={end}>
      <span className="sr-only" role="status" aria-live="polite">{live}</span>
      {!it ? <Skeleton className="h-64" /> : (
        <>
          <RuleChip it={it} cracked={cracked === it.ruleId} reduce={reduce} />
          <div className="my-6 text-center"><div className="flex items-center justify-center gap-2"><LangDot lang={it.fromLang} /><span lang={it.fromLang} className="word text-[32px]">{it.source}</span></div><p className="mt-1 text-muted">{it.glossEn} · In {LANG_NAME[lang]}?</p></div>
          <div className="grid grid-cols-2 gap-3">
            {it.options.map((o, n) => {
              const right = pick && o === it.answer;
              const wrong = pick === o && o !== it.answer;
              return <button key={o} onClick={() => choose(o)} className={cn("word h-[52px] rounded-md border border-border-strong text-xl transition", right ? "border-olive bg-olive-tint" : wrong ? "bg-surface-2 text-ink-2 line-through" : "bg-surface hover:bg-surface-2")}><span aria-hidden className="keyhint mr-2 font-mono text-xs text-muted">{n + 1}</span><span lang={lang}>{o}</span></button>;
            })}
          </div>
          <AnimatePresence>
            {pick && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5 space-y-2 rounded-lg bg-surface-2 p-4 text-sm text-ink-2">
                <RuleSplit it={it} />
                <p>{firstSentences(it.explanationMd, 2)}</p>
                {it.unlockCount !== undefined && it.unlockCount > 0 && cracked !== it.ruleId && <p className="text-muted">This rule opens {plural(it.unlockCount, "more word")} for you.</p>}
                <Button className="mt-1 w-full" onClick={next}>Continue</Button>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </DrillShell>
  );
}
