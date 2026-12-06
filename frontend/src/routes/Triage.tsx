import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { useTriage, useTriageNext } from "@/api/hooks";
import type { ConceptSummary } from "@/api/types";
import { AudioButton } from "@/components/ui/AudioButton";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/EmptyState";
import { Arch } from "@/components/ui/Icons";
import { Kbd } from "@/components/ui/Kbd";
import { LangDot } from "@/components/ui/LangDot";
import { Skeleton } from "@/components/ui/Skeleton";
import { TransferBadge } from "@/components/ui/TransferBadge";
import { Word } from "@/components/ui/Word";
import { FocusHeader } from "@/features/study/FocusHeader";
import { SignatureA } from "@/features/shell/SignatureA";
import { useToast } from "@/features/shell/Toasts";
import { useAudio } from "@/hooks/useAudio";
import { useFocus } from "@/hooks/useFocus";
import { useHotkeys } from "@/hooks/useHotkeys";
import { useLeave } from "@/hooks/useLeave";

const THRESH = 96;
const NAME = { es: "Spanish", ca: "Catalan", it: "Italian", fr: "French", en: "English", ar: "Arabic" } as const;

function SwipeCard({ c, revealed, onReveal, onVerdict, lang }: { c: ConceptSummary; revealed: boolean; onReveal: () => void; onVerdict: (v: "known" | "learn") => void; lang: "es" | "ca" | "it" }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-6, 6]);
  const obvious = useTransform(x, [20, THRESH * 1.4], [0, 1]);
  const learn = useTransform(x, [-THRESH * 1.4, -20], [1, 0]);
  const f = c.forms[lang];
  const via = c.transfer[lang].via;
  const viaForm = via && via !== "es" && via !== "ca" && via !== "it" ? c.forms[via] : null;
  const fling = (dir: 1 | -1) => {
    void animate(x, dir * 500, { duration: 0.2 }).then(() => onVerdict(dir === 1 ? "known" : "learn"));
  };
  const flingRef = useRef(fling);
  useEffect(() => { flingRef.current = fling; });
  useEffect(() => {
    const h = (e: Event) => flingRef.current((e as CustomEvent<1 | -1>).detail);
    window.addEventListener("triage-fling", h);
    return () => window.removeEventListener("triage-fling", h);
  }, []);
  return (
    <div className="relative">
      <motion.div
        drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.9} style={{ x, rotate }}
        onDragEnd={(_, i) => { if (i.offset.x > THRESH) fling(1); else if (i.offset.x < -THRESH) fling(-1); else void animate(x, 0, { type: "spring", stiffness: 500, damping: 30 }); }}
        onTap={() => !revealed && onReveal()}
        className="relative flex h-[340px] cursor-grab touch-pan-y flex-col rounded-xl border border-border bg-surface p-5 shadow-e1 active:cursor-grabbing"
      >
        <motion.span style={{ opacity: obvious }} className="absolute top-5 left-5 rounded-md border-2 border-olive px-2 py-0.5 text-sm font-bold tracking-wide text-olive-text uppercase">I knew it</motion.span>
        <motion.span style={{ opacity: learn }} className="absolute top-5 right-5 rounded-md border-2 border-accent px-2 py-0.5 text-sm font-bold tracking-wide text-accent-text uppercase">New to me</motion.span>
        <div className="flex items-center justify-between"><span className="text-2xl" aria-hidden>{revealed ? c.emoji : ""}</span><TransferBadge transfer={c.transfer[lang]} score /></div>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <Word as="h1" lang={lang} lemma={f.lemma} article={f.article} className="text-[40px] leading-[44px] font-medium tracking-[-0.02em]" />
          {!revealed && <p className="mt-5 text-sm text-muted">tap or press <Kbd>Space</Kbd> to check</p>}
          {revealed && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32 }} className="mt-5 space-y-2">
              <p lang="en" className="text-lg font-semibold">{c.glossEn}</p>
              {viaForm && via && (
                <p className="flex items-center justify-center gap-2 text-ink-2"><LangDot lang={via} /><Word lang={via} lemma={viaForm.lemma} className={via === "ar" ? "text-xl" : "text-base"} /><Arch size={12} className="text-sea" /><span lang={lang} className="word text-base">{f.lemma}</span></p>
              )}
              <div className="flex justify-center"><AudioButton audioRef={`c:${c.id}:${lang}`} lang={lang} text={f.lemma} label={`${f.lemma}, ${lang}`} size="compact" /></div>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default function Triage() {
  const { focus } = useFocus();
  const q = useTriageNext(focus, 30);
  const triage = useTriage();
  const leave = useLeave();
  const toast = useToast();
  const audio = useAudio();
  const { settings } = useFocus();
  const [stack, setStack] = useState<ConceptSummary[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const knownRun = useRef(0);
  const [hist, setHist] = useState<{ c: ConceptSummary; v: "known" | "learn" }[]>([]);
  const [tick, setTick] = useState<string | null>(null);

  useEffect(() => { if (q.data && stack === null) setStack(q.data.items); }, [q.data, stack]);
  const current = stack?.[0];

  const verdict = useCallback((v: "known" | "learn") => {
    if (!current) return;
    triage.mutate({ conceptId: current.id, lang: focus, verdict: v });
    audio.stop();
    if ("vibrate" in navigator) navigator.vibrate(8);
    setHist((h) => [...h, { c: current, v }]);
    setStack((s) => (s ? s.slice(1) : s));
    setRevealed(false);
    if (v === "known") {
      knownRun.current += 1;
      if (knownRun.current % 10 === 0) {
        setTick(`${knownRun.current} more ${NAME[focus]} words you already had.`);
        window.setTimeout(() => setTick(null), 1600);
      }
    }
  }, [current, triage, focus, audio]);

  const undo = useCallback(() => {
    const last = hist[hist.length - 1];
    if (!last) return;
    setHist((h) => h.slice(0, -1));
    setStack((s) => (s ? [last.c, ...s] : s));
    if (last.v === "known") knownRun.current = Math.max(0, knownRun.current - 1);
    setRevealed(false);
    toast("Undone. Choose again.");
  }, [hist, toast]);

  const reveal = useCallback(() => {
    setRevealed(true);
    if (current && settings.autoplayAudio) void audio.play(`c:${current.id}:${focus}`, { lang: focus, text: current.forms[focus].lemma, auto: true });
  }, [current, settings.autoplayAudio, audio, focus]);

  const fire = (d: 1 | -1) => window.dispatchEvent(new CustomEvent("triage-fling", { detail: d }));
  useHotkeys({ ArrowRight: () => fire(1), k: () => fire(1), ArrowLeft: () => fire(-1), j: () => fire(-1), " ": () => (revealed ? undefined : reveal()), u: undo, z: undo, Escape: () => leave("/") });

  const header = <FocusHeader onClose={() => leave("/")} title={`Word check · ${NAME[focus]}`} right={<span className="tnum ml-auto text-sm text-muted">{stack ? stack.length : "…"} left</span>} />;
  if (q.isError) return <div className="min-h-dvh">{header}<ErrorState onRetry={() => void q.refetch()} /></div>;
  if (!stack) return <div className="min-h-dvh">{header}<div className="mx-auto max-w-[420px] px-5 pt-6"><Skeleton className="h-[340px] w-full" /></div></div>;
  if (!current) {
    const k = hist.filter((h) => h.v === "known");
    const l = hist.length - k.length;
    const remaining = q.data?.remaining ?? 0;
    const vias = new Map<string, number>();
    for (const h of k) { const v = h.c.transfer[focus].via; if (v) vias.set(v, (vias.get(v) ?? 0) + 1); }
    const topVia = [...vias.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] as keyof typeof NAME | undefined;
    const more = () => { setHist([]); void q.refetch().then((r) => setStack(r.data?.items ?? [])); };
    return (
      <div className="min-h-dvh">
        <FocusHeader onClose={() => leave("/")} />
        <div className="mx-auto max-w-[560px] px-5 pt-2 pb-10">
          <h1 className="word mb-2 text-[28px] leading-[34px] font-[550]">{remaining === 0 ? "Inbox zero." : "Batch done."}</h1>
          <p className="mb-1 text-ink-2">{k.length} you already had · {l} to learn.</p>
          {topVia && k.length > 0 && <p className="mb-5 text-ink-2">Your {NAME[topVia]} has done a lot of the work.</p>}
          <SignatureA lang={focus} cta={false} caption="After this batch" delta={k.length ? `+${k.length} words confirmed.` : undefined} />
          <div className="mt-5 flex gap-2">
            {l > 0 && <Link to="/study" className="flex-1"><Button size="lg" className="w-full">Start learning the {l} new {l === 1 ? "word" : "words"}</Button></Link>}
            {remaining > 0 ? <Button size="lg" variant={l > 0 ? "secondary" : "primary"} className="flex-1" onClick={more}>30 more</Button> : <Link to="/" className="flex-1"><Button size="lg" variant="secondary" className="w-full">Today</Button></Link>}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex min-h-dvh flex-col">
      {header}
      <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col px-5 pt-4">
        <p className="mb-3 min-h-5 text-center text-sm text-muted" aria-live="polite">{tick ? <span className="text-olive-text">{tick}</span> : hist.length < 3 ? "Could you read this word without studying? Check the meaning, then say if it was obvious." : "\u00a0"}</p>
        <AnimatePresence mode="wait">
          <motion.div key={current.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.2 }}>
            <SwipeCard c={current} revealed={revealed} onReveal={reveal} onVerdict={verdict} lang={focus} />
          </motion.div>
        </AnimatePresence>
        <div className="mt-auto grid grid-cols-2 gap-3 pt-6 pb-[max(20px,env(safe-area-inset-bottom))] lg:mt-8 lg:mb-auto">
          <Button size="lg" variant="secondary" onClick={() => fire(-1)}>← New to me</Button>
          <Button size="lg" onClick={() => fire(1)}>I knew it →</Button>
        </div>
        <button onClick={undo} disabled={!hist.length} className="mx-auto mb-1 text-sm text-muted hover:text-ink disabled:opacity-0">Undo <Kbd>U</Kbd></button>
        <p className="mx-auto mb-4 max-w-[34ch] text-center text-xs text-muted">The badge shows how much the word looks like French, English or Arabic. Words you knew count as readable; the rest are saved for you to learn.</p>
      </div>
    </div>
  );
}
