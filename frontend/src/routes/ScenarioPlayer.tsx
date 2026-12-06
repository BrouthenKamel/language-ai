import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { motion } from "motion/react";
import { RotateCcw } from "lucide-react";
import { useCreateCards, useScenario, useScenarios, useScenarioRun } from "@/api/hooks";
import type { Quality, Scenario, ScenarioChoice, ScenarioNode, Target } from "@/api/types";
import { AudioButton } from "@/components/ui/AudioButton";
import { Button } from "@/components/ui/Button";
import { InfoChip } from "@/components/ui/Chip";
import { ErrorState } from "@/components/ui/EmptyState";
import { Kbd } from "@/components/ui/Kbd";
import { CornerDownLeft } from "lucide-react";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Skeleton } from "@/components/ui/Skeleton";
import { FocusHeader } from "@/features/study/FocusHeader";
import { useFocus } from "@/hooks/useFocus";
import { useAudio } from "@/hooks/useAudio";
import { useHotkeys } from "@/hooks/useHotkeys";
import { cn } from "@/lib/cn";
import { nextScenario } from "@/lib/scenarioOrder";
import { useToast } from "@/features/shell/Toasts";
import { useLeave } from "@/hooks/useLeave";

interface Turn { node: ScenarioNode; choice?: ScenarioChoice; repair?: boolean }
const Q: Record<Quality, { chip: string; border: string; tone: "olive" | "saffron" | "muted" }> = {
  best: { chip: "Natural.", border: "border-l-olive", tone: "olive" },
  ok: { chip: "Works.", border: "border-l-saffron", tone: "saffron" },
  wrong: { chip: "Hmm.", border: "border-l-border-strong", tone: "muted" },
};

function Player({ s, lang }: { s: Scenario; lang: Target }) {
  const audio = useAudio();
  const { settings } = useFocus();
  const byId = useMemo(() => new Map(s.nodes.map((n) => [n.id, n])), [s]);
  const [turns, setTurns] = useState<Turn[]>([{ node: byId.get(s.start)! }]);
  const [picked, setPicked] = useState<ScenarioChoice | null>(null);
  const [en, setEn] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const cur = turns[turns.length - 1]!;
  const node = cur.node;
  const choices = useMemo(() => [...(node.choices ?? [])].sort(() => Math.random() - 0.5), [node.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = (n: ScenarioNode) => n.text[lang] ?? n.en;
  const ended = !!node.outcome && !picked;

  useEffect(() => {
    if (node.speaker !== "you" && settings.autoplayAudio) void audio.play(`n:${s.id}:${node.id}:${lang}`, { lang, text: text(node), auto: true, kind: "sentence" });
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id]);

  const choose = (c: ScenarioChoice) => { if (!picked) { setPicked(c); if ("vibrate" in navigator && c.quality !== "wrong") navigator.vibrate(8); } };
  const next = () => {
    if (!picked) return;
    const n = byId.get(picked.next);
    setTurns((t) => [...t.slice(0, -1), { ...t[t.length - 1]!, choice: picked }, ...(n ? [{ node: n, repair: picked.quality === "wrong" }] : [])]);
    setPicked(null);
  };
  useHotkeys({
    ...Object.fromEntries(choices.map((c, i) => [String(i + 1), () => choose(c)])),
    Enter: () => next(), " ": () => void audio.play(`n:${s.id}:${node.id}:${lang}`, { lang, text: text(node), kind: "sentence" }), e: () => setEn((v) => !v),
  });

  const progress = turns.length / (s.nodes.length || 1);

  if (ended) {
    return <Ending s={s} lang={lang} turns={turns} outcome={node.outcome!} onReplay={() => { setTurns([{ node: byId.get(s.start)! }]); setPicked(null); }} />;
  }

  return (
    <>
      <FocusHeaderDots s={s} progress={progress} />
      <div className="mx-auto flex min-h-[calc(100dvh-56px)] w-full max-w-[560px] flex-col px-5">
        <div className="flex-1 space-y-3 pb-4">
          {turns.map((t, i) => (
            <div key={i} className="space-y-3">
              <NodeBubble n={t.node} text={text(t.node)} role={s.npcRoleEn} lang={lang} sid={s.id} en={en} repair={t.repair} />
              {t.choice && <div className="flex justify-end"><div className="max-w-[85%] rounded-lg rounded-tr-[4px] bg-accent-tint px-4 py-3 text-[17px]"><span lang={lang} className="word">{t.choice.text[lang] ?? t.choice.en}</span></div></div>}
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <div className="sticky bottom-0 -mx-5 border-t border-border bg-paper px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
          {!picked ? (
            <>
              <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">Choose</span><button onClick={() => setEn(!en)} className="text-xs font-medium text-muted hover:text-ink">EN <Kbd>E</Kbd></button></div>
              <div className="space-y-2">
                {choices.map((c, i) => (
                  <button key={c.next + i} onClick={() => choose(c)} className="flex w-full gap-3 rounded-md border border-border-strong bg-surface p-3.5 text-left transition hover:bg-surface-2 active:scale-[0.99]">
                    <span aria-hidden className="keyhint mt-1 font-mono text-xs text-muted">{i + 1}</span>
                    <span><span lang={lang} className="word text-[17px] leading-6">{c.text[lang] ?? c.en}</span>{en && <span className="mt-0.5 block text-sm text-muted">{c.en}</span>}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <div className={cn("rounded-md border border-border border-l-[3px] bg-surface p-3.5", Q[picked.quality].border)}>
                <span lang={lang} className="word text-[17px]">{picked.text[lang] ?? picked.en}</span>
                <div className="mt-2 flex items-start gap-2"><InfoChip tone={cur.repair && picked.quality === "best" ? "olive" : Q[picked.quality].tone}>{cur.repair ? "Repaired." : Q[picked.quality].chip}</InfoChip><p className="text-sm text-ink-2">{picked.feedbackEn}</p></div>
              </div>
              <Button size="lg" className="mt-3 w-full" onClick={next}>Continue <Kbd className="ml-1 border-transparent bg-black/20 text-accent-on"><CornerDownLeft size={11} /></Kbd></Button>
            </motion.div>
          )}
        </div>
      </div>
    </>
  );
}

function FocusHeaderDots({ s, progress }: { s: Scenario; progress: number }) {
  const leave = useLeave();
  return <FocusHeader onClose={() => leave(`/scenarios/${s.id}`)} pct={Math.min(100, progress * 100)} title={s.titleEn} fullBar />;
}

const HEAD: Record<"success" | "partial" | "fail", string> = {
  success: "Done. You got what you came for.",
  partial: "You got there, with a detour.",
  fail: "That one got away. Try a different line?",
};

/** Ending screen: auto-saves the run once, then hands off to the next step. */
function Ending({ s, lang, turns, outcome, onReplay }: { s: Scenario; lang: Target; turns: Turn[]; outcome: "success" | "partial" | "fail"; onReplay: () => void }) {
  const nav = useNavigate();
  const leave = useLeave();
  const toast = useToast();
  const { settings } = useFocus();
  const run = useScenarioRun(s.id);
  const list = useScenarios();
  const cards = useCreateCards();
  const sent = useRef(false);
  const quals = turns.filter((t) => t.choice).map((t) => t.choice!.quality);
  const score = Math.round((100 * quals.reduce((a, q) => a + (q === "best" ? 1 : q === "ok" ? 0.6 : 0), 0)) / Math.max(1, quals.length));
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    run.mutate({ lang, path: turns.map((t) => t.node.id), qualities: quals, outcome });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const next = list.data ? nextScenario(list.data.items, settings.phase, s.id) : undefined;
  const head = s.outcomeEn?.[outcome] ?? HEAD[outcome];
  const col = score >= 80 ? "var(--olive)" : score >= 50 ? "var(--saffron)" : "var(--muted)";
  const detour = turns.findIndex((t) => t.choice?.quality === "wrong");
  const wrong = detour >= 0 ? turns[detour]!.choice : undefined;
  const repair = detour >= 0 ? turns.slice(detour + 1).find((t) => t.choice)?.choice : undefined;
  const [shown, setShown] = useState<number | null>(null);
  const ids = s.conceptIds ?? [];
  const addAll = () =>
    cards.mutate({ conceptIds: ids, lang }, { onSuccess: (r) => { toast(`${r.created} cards added`, "success"); nav("/study"); }, onError: () => toast("Couldn't add cards. Try again.", "error") });
  return (
    <div>
      <FocusHeader onClose={() => leave("/scenarios")} title={s.titleEn} />
      <div className="mx-auto max-w-[560px] px-5 pt-4 pb-12 text-center">
        <h1 className="word text-[28px] leading-[34px] font-[550]">{head}</h1>
        <div className="my-6 flex justify-center"><ProgressRing pct={score} size={120} color={col} label={`Score ${score}`}><span className="tnum word text-4xl">{score}</span></ProgressRing></div>
        <div className="mb-2 flex justify-center gap-2" aria-label="Your path">
          {quals.map((q, i) => (
            <button key={i} onClick={() => setShown(shown === i ? null : i)} aria-label={`Turn ${i + 1}: ${q}`} className="grid size-6 place-items-center rounded-full">
              <span className={cn("size-3 rounded-full", q === "best" ? "bg-olive" : q === "ok" ? "bg-saffron" : "bg-border-strong", shown === i && "ring-2 ring-ink ring-offset-2 ring-offset-paper")} />
            </button>
          ))}
        </div>
        <div className="mb-6 min-h-6 text-sm text-ink-2" aria-live="polite">
          {shown !== null && (() => { const c = turns.filter((t) => t.choice)[shown]?.choice; return c ? <span><span lang={lang} className="word">{c.text[lang] ?? c.en}</span> · {c.feedbackEn}</span> : null; })()}
        </div>
        {wrong && (
          <section className="mb-6 rounded-lg bg-surface-2 p-4 text-left">
            <h2 className="mb-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase">Your detour</h2>
            <p lang={lang} className="word text-[17px]">{wrong.text[lang] ?? wrong.en}</p>
            <p className="mt-1 text-sm text-ink-2">{wrong.feedbackEn}</p>
            {repair && <p className="mt-2 text-sm text-olive-text">Repaired: <span lang={lang} className="word">{repair.text[lang] ?? repair.en}</span></p>}
          </section>
        )}
        <h2 className="mb-2 text-left text-xs font-semibold tracking-[0.06em] text-muted uppercase">Key phrases</h2>
        <ul className="mb-3 divide-y divide-border rounded-lg border border-border bg-surface text-left">{s.keyPhrases.map((k, i) => <li key={i} className="flex items-center gap-3 px-4 py-3"><span lang={lang} className="word flex-1 text-[17px]">{k.text[lang]}</span><AudioButton audioRef={`k:${s.id}:${i}:${lang}`} lang={lang} text={k.text[lang]} label="key phrase" size="compact" kind="sentence" /></li>)}</ul>
        {ids.length > 0 && <Button variant="secondary" className="mb-6 w-full" loading={cards.isPending} onClick={addAll}>Study these words ({ids.length})</Button>}
        <div className="flex gap-2">
          <Button size="lg" variant="secondary" className="flex-1" onClick={onReplay}>Replay</Button>
          <Button size="lg" className="flex-1" onClick={() => nav(next ? `/scenarios/${next.id}` : "/scenarios")}>{next ? "Next scenario →" : "All scenarios"}</Button>
        </div>
      </div>
    </div>
  );
}

function NodeBubble({ n, text, role, lang, sid, en, repair }: { n: ScenarioNode; text: string; role: string; lang: Target; sid: string; en: boolean; repair?: boolean }) {
  if (n.speaker === "narrator") return <p className="flex items-center gap-3 py-2 text-center text-sm text-muted italic before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border"><span lang={lang}>{text}</span></p>;
  return (
    <div>
      {repair && <div className="mb-2 flex items-center gap-1.5 text-xs text-muted"><RotateCcw size={12} />Hmm. Let&apos;s see how they react.</div>}
      <div className="mb-1 text-xs font-semibold tracking-[0.06em] text-muted uppercase">{role.split(" at ")[0]}</div>
      <div className={cn("max-w-[85%] rounded-lg rounded-tl-[4px] border bg-surface p-4", repair ? "border-dashed border-border-strong" : "border-border")}>
        <div className="flex items-start gap-3"><p lang={lang} className="word flex-1 text-[19px] leading-7">{text}</p><AudioButton audioRef={`n:${sid}:${n.id}:${lang}`} lang={lang} text={text} label="line" size="compact" kind="sentence" /></div>
        {en && <p className="mt-2 border-t border-dashed border-border pt-2 text-sm text-muted">{n.en}</p>}
      </div>
    </div>
  );
}

export default function ScenarioPlayer() {
  const { id = "" } = useParams();
  const { data, isError, refetch } = useScenario(id);
  const { focus } = useFocus();
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (!data) return <div className="mx-auto max-w-[560px] space-y-3 px-5 pt-20"><Skeleton className="h-24 w-4/5" /></div>;
  const lang: Target = data.langs.includes(focus) ? focus : (data.langs[0] ?? "es");
  return <Player key={data.id} s={data} lang={lang} />;
}
void Link;
