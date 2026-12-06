import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useCheckAnswer, useQueue, useReview } from "@/api/hooks";
import type { CheckResult, ConceptDetail, QueueItem, Rating, Target } from "@/api/types";
import { AudioButton } from "@/components/ui/AudioButton";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/EmptyState";
import { Kbd } from "@/components/ui/Kbd";
import { CornerDownLeft, RotateCcw, Turtle } from "lucide-react";
import { LangDot } from "@/components/ui/LangDot";
import { Sheet } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { Word } from "@/components/ui/Word";
import { Arch } from "@/components/ui/Icons";
import { FocusHeader } from "@/features/study/FocusHeader";
import { RatingBar } from "@/features/study/RatingBar";
import { InterferenceExplainer, VerdictPanel } from "@/features/study/Verdict";
import { Sentence } from "@/features/concept/ExampleCard";
import { arabicLoan, loanMorph } from "@/lib/loan";
import { cn } from "@/lib/cn";
import { useAudio } from "@/hooks/useAudio";
import { useFocus } from "@/hooks/useFocus";
import { useHotkeys } from "@/hooks/useHotkeys";
import { EmptyQueue } from "@/features/study/EmptyQueue";
import { Summary } from "@/features/study/Summary";
import { clearSession, loadSession, saveSession, type Result } from "@/features/study/session";
import { useLeave } from "@/hooks/useLeave";

const ACCENTS: Record<Target, string[]> = {
  es: ["á", "é", "í", "ó", "ú", "ñ", "ü", "¿", "¡"],
  ca: ["à", "è", "é", "í", "ï", "ò", "ó", "ú", "ü", "ç", "l·l"],
  it: ["à", "è", "é", "ì", "ò", "ù"],
};
const HINT_KEY = "pont.studyIntroSeen";
const hintSeen = () => { try { return localStorage.getItem(HINT_KEY) === "1"; } catch { return true; } };

function IntroHint({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div role="note" className="mx-auto mt-3 w-full max-w-[560px] px-5">
      <div className="flex items-start gap-3 rounded-lg bg-surface-2 p-3 text-sm text-ink-2">
        <p className="flex-1">Your first cards come in three kinds: <b className="font-semibold text-ink">recognize</b> (see a word, think of its meaning), <b className="font-semibold text-ink">listen</b> (hear it, then check) and <b className="font-semibold text-ink">type it</b> (write the word from its meaning). Rate how it felt each time.</p>
        <button onClick={onDismiss} className="min-h-11 shrink-0 px-2 font-medium text-ink hover:underline">Got it</button>
      </div>
    </div>
  );
}

const NAME: Record<Target, string> = { es: "Spanish", ca: "Catalan", it: "Italian" };

function MiniBridge({ c, lang }: { c: ConceptDetail; lang: Target }) {
  const via = c.transfer[lang].via;
  if (!via || via === "es" || via === "ca" || via === "it") return null;
  const f = c.forms[via];
  const morph = via === "ar" ? loanMorph(arabicLoan(c.etymology, lang), c.forms[lang].lemma) : null;
  return (
    <p className={cn("flex items-center justify-center gap-2 text-sm text-ink-2", via === "ar" && "mx-auto w-fit border-l-2 border-saffron pl-2")}>
      <LangDot lang={via} /> <Word lang={via} lemma={f.lemma} vocalized={f.vocalized} className={via === "ar" ? "text-lg" : "text-[15px]"} /> <Arch size={12} className="text-sea" />
      <Word lang={lang} lemma={c.forms[lang].lemma} mark={morph ? { len: morph.prefix.length, on: true } : undefined} />
    </p>
  );
}

function Reveal({ c, lang }: { c: ConceptDetail; lang: Target }) {
  const ex = c.examples[0];
  return (
    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }} className="overflow-hidden">
      <div className="mt-5 space-y-3 border-t border-border pt-5 text-center">
        <p lang="en" className="text-xl font-semibold">{c.glossEn}</p>
        <MiniBridge c={c} lang={lang} />
        {ex && <p className="word text-[15px] text-ink-2"><Sentence ex={ex} lang={lang} /></p>}
      </div>
    </motion.div>
  );
}

function Card({ item, onRate, autoplay }: { item: QueueItem; onRate: (r: Rating, extra?: { answer?: string; interferenceLang?: Target; interference?: { given: string; expected: string; lang: Target } }) => void; autoplay: boolean }) {
  const { concept: c, lang, kind } = item;
  const f = c.forms[lang];
  const [revealed, setRevealed] = useState(false);
  const [answer, setAnswer] = useState("");
  const [res, setRes] = useState<CheckResult | null>(null);
  const check = useCheckAnswer();
  const audio = useAudio();
  const inputRef = useRef<HTMLInputElement>(null);
  const ref = `c:${c.id}:${lang}`;

  useEffect(() => {
    if (kind === "produce") inputRef.current?.focus();
    if (autoplay && kind !== "produce") void audio.play(ref, { lang, text: f.lemma, auto: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.cardId]);

  const done = kind === "produce" ? !!res : revealed;
  const suggested = res?.suggestedRating;
  const finish = useCallback((r: Rating) => {
    onRate(r, res ? { answer, interferenceLang: res.verdict === "sibling" ? res.sibling?.lang : undefined, interference: res.verdict === "sibling" && res.sibling ? { given: c.forms[res.sibling.lang].lemma, expected: f.lemma, lang: res.sibling.lang } : undefined } : undefined);
    if ("vibrate" in navigator && r > 1) navigator.vibrate(8);
  }, [onRate, res, answer, c.forms, f.lemma]);

  const submit = () => {
    if (!answer.trim() || check.isPending) return;
    check.mutate({ cardId: item.cardId, answer }, { onSuccess: setRes });
  };
  useHotkeys({
    " ": () => { if (done) finish(3); else if (kind !== "produce") setRevealed(true); },
    1: () => done && finish(1), 2: () => done && finish(2), 3: () => done && finish(3), 4: () => done && finish(4),
    p: () => void audio.play(ref, { lang, text: f.lemma }),
    r: () => void audio.play(ref, { lang, text: f.lemma }),
    s: () => { audio.setSpeed(0.75); void audio.play(ref, { lang, text: f.lemma }); },
    Enter: () => { if (done) finish(suggested ?? 3); else if (kind === "produce") submit(); else setRevealed(true); },
  });
  // Enter inside the input must reach submit/continue too (single keys are ignored while typing).
  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); if (done) finish(suggested ?? 3); else submit(); }
  };

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-5">
      <div className="flex flex-1 flex-col justify-center pb-6 text-center">
        <div className="mb-6 flex items-center justify-center gap-2 text-sm text-muted"><LangDot lang={lang} /><span>·</span><span>{kind === "produce" ? "type it" : kind === "listen" ? "listen" : c.pos}</span></div>
        {kind === "recognize" && (
          <>
            <div className="flex items-center justify-center gap-3">
              <Word as="h1" lang={lang} lemma={f.lemma} article={f.article} className="text-[48px] leading-[52px] font-medium tracking-[-0.02em]" />
            </div>
            <div className="mt-4 flex justify-center"><AudioButton audioRef={ref} lang={lang} text={f.lemma} label={`${f.lemma}, ${lang}`} size="lg" /></div>
            {f.ipa && <p className="mt-2 font-mono text-[13px] text-muted">/{f.ipa}/</p>}
            {!revealed && <p className="mt-4 text-sm text-muted">What does it mean? Think first, then show.</p>}
            {revealed && <Reveal c={c} lang={lang} />}
          </>
        )}
        {kind === "listen" && (
          <>
            <div className="flex justify-center"><AudioButton audioRef={ref} lang={lang} text={f.lemma} label={`${f.lemma}, ${lang}`} size="xl" /></div>
            <p className="mt-3 text-sm text-muted">What does it mean?</p>
            <div className="mt-3 flex justify-center gap-2">
              <Button variant="secondary" className="h-11 rounded-md" onClick={() => void audio.play(ref, { lang, text: f.lemma })}><RotateCcw size={16} />Replay<Kbd>R</Kbd></Button>
              <Button variant="secondary" className="h-11 rounded-md" onClick={() => { audio.setSpeed(0.75); void audio.play(ref, { lang, text: f.lemma }); }}><Turtle size={16} />0.75× Slow<Kbd>S</Kbd></Button>
            </div>
            {revealed && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6 space-y-2">
                <Word as="h1" lang={lang} lemma={f.lemma} article={f.article} className="text-[40px] leading-[44px] font-medium" />
                {f.ipa && <p className="font-mono text-[13px] text-muted">/{f.ipa}/</p>}
                <Reveal c={c} lang={lang} />
              </motion.div>
            )}
          </>
        )}
        {kind === "produce" && (
          <>
            <h1 lang="en" className="text-xl font-semibold">{c.glossEn}</h1>
            <div className="mt-3 space-y-1 text-[15px] text-ink-2">
              {(["fr", "ar"] as const).map((k) => (
                <p key={k} className="flex items-center justify-center gap-2"><LangDot lang={k} /><Word lang={k} lemma={c.forms[k].lemma} vocalized={c.forms[k].vocalized} article={c.forms[k].article} className={k === "ar" ? "text-[22px]" : "text-lg"} /></p>
              ))}
            </div>
            <div className="mt-2 inline-flex items-center justify-center gap-1 self-center rounded-[6px] bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-2">→ {lang.toUpperCase()}</div>
            <input
              ref={inputRef} value={answer} onChange={(e) => setAnswer(e.target.value)} onKeyDown={onInputKey} disabled={!!res}
              lang={lang} autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label={`Type the ${NAME[lang]} word`} placeholder={`in ${NAME[lang]}`}
              className="word mt-4 h-14 w-full rounded-md border border-border-strong bg-surface-2 text-center text-2xl outline-none placeholder:text-faint focus:border-sea disabled:opacity-70"
            />
            {!res && (
              <div className="mt-3 flex flex-wrap justify-center gap-1.5 lg:hidden">
                {ACCENTS[lang].map((a) => (
                  <button key={a} onMouseDown={(e) => e.preventDefault()} onClick={() => { setAnswer((v) => v + a); inputRef.current?.focus(); }} className="grid size-11 place-items-center rounded-md border border-border bg-surface text-lg">{a}</button>
                ))}
              </div>
            )}
            <div className="mt-4 text-left">{res && <VerdictPanel r={res} answer={answer} concept={c} lang={lang} />}</div>
          </>
        )}
      </div>
      <div className="pb-[max(16px,env(safe-area-inset-bottom))]">
        {done ? <RatingBar onRate={finish} suggested={suggested} intervals={item.intervals} /> : kind === "produce" ? (
          <Button size="lg" className="w-full" onClick={submit} loading={check.isPending} disabled={!answer.trim()}>Check <Kbd className="ml-1 border-transparent bg-black/20 text-accent-on"><CornerDownLeft size={11} /></Kbd></Button>
        ) : (
          <Button size="lg" variant="secondary" className="w-full" onClick={() => setRevealed(true)}>Show <Kbd className="ml-1">Space</Kbd></Button>
        )}
      </div>
      <InterferenceExplainer show={res?.verdict === "sibling"} />
    </div>
  );
}

export default function Study() {
  const { focus } = useFocus();
  const q = useQueue(focus, 50);
  const review = useReview();
  const exit = useLeave();
  const { settings } = useFocus();
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<Result[]>(() => loadSession().results);
  const [leave, setLeave] = useState(false);
  const t0 = useRef(Date.now());
  const started = useRef(loadSession().startedAt);
  const audio = useAudio();
  const [hint, setHint] = useState(() => !hintSeen());
  const dismissHint = () => { try { localStorage.setItem(HINT_KEY, "1"); } catch { /* ignore */ } setHint(false); };

  useEffect(() => {
    if (q.data && items === null) { setItems(q.data.items); t0.current = Date.now(); }
  }, [q.data, items]);
  useEffect(() => { saveSession(results, started.current); }, [results]);

  const rate = useCallback((r: Rating, extra?: { answer?: string; interferenceLang?: Target; interference?: { given: string; expected: string; lang: Target } }) => {
    if (!items) return;
    const it = items[idx];
    if (!it) return;
    audio.stop();
    review.mutate({ cardId: it.cardId, rating: r, durationMs: Date.now() - t0.current, answer: extra?.answer, interferenceLang: extra?.interferenceLang });
    const tr = it.concept.transfer[it.lang];
    setResults((x) => [...x, {
      cardId: it.cardId, conceptId: it.concept.id, word: it.concept.forms[it.lang].lemma, rating: r, kind: it.kind,
      interference: extra?.interference ? { ...extra.interference, focus: it.lang } : undefined,
      isNew: it.state === "new", via: tr.via, rule: it.concept.ruleMatches.find((m) => m.ruleId === tr.ruleId)?.title ?? null,
    }]);
    setIdx((i) => i + 1);
    t0.current = Date.now();
  }, [items, idx, review, audio]);

  const total = items?.length ?? 0;
  useHotkeys({ Escape: () => (total - idx > 3 ? setLeave(true) : exit("/")) }, true);
  const header = <FocusHeader onClose={() => (total - idx > 3 ? setLeave(true) : exit("/"))} pct={total ? (idx / total) * 100 : 0} right={<span className="tnum text-sm text-muted">{Math.min(idx + 1, total)} / {total}</span>} />;

  if (q.isError) return <div className="min-h-dvh">{header}<ErrorState onRetry={() => void q.refetch()} /></div>;
  if (!items) return <div className="min-h-dvh">{header}<div className="mx-auto max-w-[560px] space-y-4 px-5 pt-16"><Skeleton className="mx-auto h-14 w-3/5" /><Skeleton className="mx-auto h-14 w-14 rounded-full" /></div></div>;
  if (items.length === 0) return <div className="min-h-dvh"><FocusHeader onClose={() => exit("/")} /><EmptyQueue focus={focus} onStarted={() => { setItems(null); setIdx(0); void q.refetch(); }} /></div>;

  if (idx >= items.length) {
    return <Summary results={results} startedAt={started.current} focus={focus} onMore={() => { clearSession(); setResults([]); started.current = Date.now(); setItems(null); setIdx(0); void q.refetch(); }} />;
  }
  const item = items[idx]!;
  return (
    <div className="flex min-h-dvh flex-col">
      {header}
      {hint && idx === 0 && items.every((i) => i.state === "new") && <IntroHint onDismiss={dismissHint} />}
      <AnimatePresence mode="wait">
        <motion.div key={item.cardId} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="flex flex-1 flex-col">
          <Card item={item} onRate={rate} autoplay={settings.autoplayAudio} />
        </motion.div>
      </AnimatePresence>
      <Sheet open={leave} onClose={() => setLeave(false)} title="Leave this session?">
        <p className="text-ink-2">Progress so far is saved.</p>
        <div className="mt-4 flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => setLeave(false)}>Keep going</Button><Button className="flex-1" onClick={() => exit("/")}>Leave</Button></div>
      </Sheet>
    </div>
  );
}
