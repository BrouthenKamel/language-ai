import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { useCheckAnswer, useQueue, useReview } from "@/api/hooks";
import type { CheckResult, ConceptDetail, QueueItem, Rating, Target } from "@/api/types";
import { AudioButton } from "@/components/ui/AudioButton";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Kbd } from "@/components/ui/Kbd";
import { CornerDownLeft } from "lucide-react";
import { LangDot } from "@/components/ui/LangDot";
import { Sheet } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { Word } from "@/components/ui/Word";
import { Arch } from "@/components/ui/Icons";
import { FocusHeader } from "@/features/study/FocusHeader";
import { RatingBar } from "@/features/study/RatingBar";
import { InterferenceExplainer, VerdictPanel } from "@/features/study/Verdict";
import { Sentence } from "@/features/concept/ExampleCard";
import { useAudio } from "@/hooks/useAudio";
import { useFocus } from "@/hooks/useFocus";
import { useHotkeys } from "@/hooks/useHotkeys";

const ACCENTS: Record<Target, string[]> = {
  es: ["á", "é", "í", "ó", "ú", "ñ", "ü", "¿", "¡"],
  ca: ["à", "è", "é", "í", "ï", "ò", "ó", "ú", "ü", "ç", "l·l"],
  it: ["à", "è", "é", "ì", "ò", "ù"],
};
const NAME: Record<Target, string> = { es: "Spanish", ca: "Catalan", it: "Italian" };

interface Result { cardId: number; conceptId: string; word: string; rating: Rating; kind: string; interference?: { given: string; expected: string; lang: Target }; isNew: boolean }

function MiniBridge({ c, lang }: { c: ConceptDetail; lang: Target }) {
  const via = c.transfer[lang].via;
  if (!via || via === "es" || via === "ca" || via === "it") return null;
  const f = c.forms[via];
  return (
    <p className="flex items-center justify-center gap-2 text-sm text-ink-2">
      <LangDot lang={via} /> <Word lang={via} lemma={f.lemma} vocalized={f.vocalized} className={via === "ar" ? "text-lg" : "text-[15px]"} /> <Arch size={12} className="text-sea" /> <span lang={lang} className="word">{c.forms[lang].lemma}</span>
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

function Card({ item, onRate, autoplay }: { item: QueueItem; onRate: (r: Rating, extra?: { answer?: string; interferenceLang?: Target; interference?: Result["interference"] }) => void; autoplay: boolean }) {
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
    onRate(r, res ? { answer, interferenceLang: res.verdict === "sibling" ? res.sibling?.lang : undefined, interference: res.verdict === "sibling" && res.sibling ? { given: res.sibling.form, expected: res.expected, lang: res.sibling.lang } : undefined } : undefined);
    if ("vibrate" in navigator && r > 1) navigator.vibrate(8);
  }, [onRate, res, answer]);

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
            {revealed && <Reveal c={c} lang={lang} />}
          </>
        )}
        {kind === "listen" && (
          <>
            <div className="flex justify-center"><AudioButton audioRef={ref} lang={lang} text={f.lemma} label={`${f.lemma}, ${lang}`} size="xl" /></div>
            <p className="mt-3 text-sm text-muted">What does it mean? <Kbd>R</Kbd> replay <Kbd>S</Kbd> slow</p>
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
        {done ? <RatingBar onRate={finish} suggested={suggested} /> : kind === "produce" ? (
          <Button size="lg" className="w-full" onClick={submit} loading={check.isPending} disabled={!answer.trim()}>Check <Kbd className="ml-1 border-current/30 bg-transparent text-accent-on"><CornerDownLeft size={11} /></Kbd></Button>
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
  const nav = useNavigate();
  const { settings } = useFocus();
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [leave, setLeave] = useState(false);
  const t0 = useRef(Date.now());
  const started = useRef(Date.now());
  const audio = useAudio();

  useEffect(() => {
    if (q.data && items === null) { setItems(q.data.items); started.current = Date.now(); t0.current = Date.now(); }
  }, [q.data, items]);

  const rate = useCallback((r: Rating, extra?: { answer?: string; interferenceLang?: Target; interference?: Result["interference"] }) => {
    if (!items) return;
    const it = items[idx];
    if (!it) return;
    audio.stop();
    review.mutate({ cardId: it.cardId, rating: r, durationMs: Date.now() - t0.current, answer: extra?.answer, interferenceLang: extra?.interferenceLang });
    setResults((x) => [...x, { cardId: it.cardId, conceptId: it.concept.id, word: it.concept.forms[it.lang].lemma, rating: r, kind: it.kind, interference: extra?.interference, isNew: it.state === "new" }]);
    setIdx((i) => i + 1);
    t0.current = Date.now();
  }, [items, idx, review, audio]);

  const total = items?.length ?? 0;
  useHotkeys({ Escape: () => (total - idx > 3 ? setLeave(true) : nav("/")) }, true);
  const header = <FocusHeader onClose={() => (total - idx > 3 ? setLeave(true) : nav("/"))} pct={total ? (idx / total) * 100 : 0} right={<span className="tnum text-sm text-muted">{Math.min(idx + 1, total)} / {total}</span>} />;

  if (q.isError) return <div className="min-h-dvh">{header}<ErrorState onRetry={() => void q.refetch()} /></div>;
  if (!items) return <div className="min-h-dvh">{header}<div className="mx-auto max-w-[560px] space-y-4 px-5 pt-16"><Skeleton className="mx-auto h-14 w-3/5" /><Skeleton className="mx-auto h-14 w-14 rounded-full" /></div></div>;
  if (items.length === 0) return <div className="min-h-dvh"><FocusHeader onClose={() => nav("/")} /><EmptyState title="Nothing due." body="Go outside and use it." action={<Link to="/triage"><Button>Triage Free Words</Button></Link>} /></div>;

  if (idx >= items.length) {
    const mins = Math.max(1, Math.round((Date.now() - started.current) / 60000));
    const good = results.filter((r) => r.rating >= 2).length;
    const mix = results.filter((r) => r.interference);
    const hard = results.filter((r) => r.rating === 1 && !r.interference);
    return (
      <div className="min-h-dvh">
        <FocusHeader onClose={() => nav("/")} />
        <div className="mx-auto max-w-[560px] px-5 pt-4 pb-10">
          <h1 className="word text-[34px] leading-10 font-[550]" style={{ fontVariationSettings: '"opsz" 48' }}>Hecho.</h1>
          <p className="mt-1 text-muted">{results.length} cards in {mins} min</p>
          {mix[0]?.interference && <p className="mt-2 text-ink-2">You confused <em>{mix[0].interference.given}</em> and <em>{mix[0].interference.expected}</em>{mix.length > 1 ? ` ${mix.length} times` : ""}. We&apos;ve made a card for that.</p>}
          <div className="mt-6 grid grid-cols-3 gap-3">
            <StatTile label="Retention" value={`${Math.round((100 * good) / Math.max(1, results.length))}%`} />
            <StatTile label="New" value={results.filter((r) => r.isNew).length} />
            <StatTile label="Mix-ups" value={mix.length} />
          </div>
          {mix.length > 0 && (<><h2 className="mt-8 mb-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase">Mix-ups</h2><ul className="space-y-1.5">{mix.map((m) => (<li key={m.cardId} className="flex items-center gap-2 text-[17px]"><LangDot lang={focus} /><span lang={focus} className="word">{m.interference?.expected}</span><span className="text-faint">⇄</span><LangDot lang={m.interference!.lang} /><span lang={m.interference?.lang} className="word">{m.interference?.given}</span></li>))}</ul></>)}
          {hard.length > 0 && (<><h2 className="mt-8 mb-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase">Struggled</h2><ul className="divide-y divide-border rounded-lg border border-border bg-surface">{hard.map((h) => (<li key={h.cardId}><Link to={`/concept/${h.conceptId}`} className="word flex px-4 py-3 text-lg" lang={focus}>{h.word}</Link></li>))}</ul></>)}
          <div className="mt-8 flex gap-2">
            <Button size="lg" variant="secondary" className="flex-1" onClick={() => nav("/")}>Done</Button>
            <Button size="lg" className="flex-1" onClick={() => { setItems(null); setIdx(0); setResults([]); void q.refetch(); }}>10 more</Button>
          </div>
        </div>
      </div>
    );
  }
  const item = items[idx]!;
  return (
    <div className="flex min-h-dvh flex-col">
      {header}
      <AnimatePresence mode="wait">
        <motion.div key={item.cardId} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="flex flex-1 flex-col">
          <Card item={item} onRate={rate} autoplay={settings.autoplayAudio} />
        </motion.div>
      </AnimatePresence>
      <Sheet open={leave} onClose={() => setLeave(false)} title="Leave this session?">
        <p className="text-ink-2">Progress so far is saved.</p>
        <div className="mt-4 flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => setLeave(false)}>Keep going</Button><Button className="flex-1" onClick={() => nav("/")}>Leave</Button></div>
      </Sheet>
    </div>
  );
}
