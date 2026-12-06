import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowLeftRight, Check } from "lucide-react";
import type { CheckResult, ConceptDetail, Target } from "@/api/types";
import { AudioButton } from "@/components/ui/AudioButton";
import { LangDot, TXT } from "@/components/ui/LangDot";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { Word } from "@/components/ui/Word";
import { alignTyped } from "@/lib/diff";

const LANG_NAME: Record<Target, string> = { es: "Spanish", ca: "Catalan", it: "Italian" };

const cost = (a: string, b: string) => alignTyped(a, b).filter((x) => x.op !== "same").length;
const closest = (typed: string, forms: string[]) => [...forms].sort((x, y) => cost(typed, x) - cost(typed, y))[0] ?? "";

/** Letter diff of the typed answer: missing letters get a saffron underline, extra letters are struck through. */
export function TypedDiff({ typed, expected }: { typed: string; expected: string }) {
  return (
    <>
      {alignTyped(typed, expected).map((s, i) =>
        s.op === "same" ? <span key={i}>{s.ch}</span> : s.op === "missing" ? (
          <span key={i} className="underline decoration-saffron decoration-2 underline-offset-2" aria-label={`missing ${s.ch}`}>_</span>
        ) : (
          <span key={i} className="text-ink-2 line-through">{s.ch}</span>
        ),
      )}
    </>
  );
}

const LS = "pont.interferenceExplained";

export function VerdictPanel({ r, answer, concept, lang }: { r: CheckResult; answer: string; concept: ConceptDetail; lang: Target }) {
  const f = concept.forms[lang];
  // `expected` may carry the article; the Word component adds it, so always pass the lemma.
  const lemma = f.lemma;
  const target = <Word lang={lang} lemma={lemma} article={f.article} className="text-[26px] leading-8" />;
  if (r.verdict === "sibling" && r.sibling) {
    const sib = r.sibling;
    const pair = concept.links.find((l) => (l.type === "divergent" || l.type === "false_friend") && l.note && ((l.a === lang && l.b === sib.lang) || (l.b === lang && l.a === sib.lang)));
    const sf = concept.forms[sib.lang];
    const note = sib.note ?? pair?.note ?? `${LANG_NAME[sib.lang]}: ${sf.lemma} · ${LANG_NAME[lang]}: ${lemma}.`;
    return (
      <motion.div role="status" initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }} className="rounded-lg border border-border bg-surface p-4" style={{ borderLeft: `2px solid var(--lang-${sib.lang})` }}>
        <div className={`flex items-center gap-2 text-xs font-semibold tracking-[0.06em] uppercase ${TXT[sib.lang]}`}><ArrowLeftRight size={14} /> Sibling interference</div>
        <p className="mt-2 text-[17px] leading-7">That&apos;s the {LANG_NAME[sib.lang]}. Right idea, wrong sibling.</p>
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-3"><span className="w-20 text-sm text-muted">you typed</span><LangDot lang={sib.lang} /><Word lang={sib.lang} lemma={sf.lemma} article={sf.article} className="text-[22px]" /></div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.12 }} className="flex items-center gap-3">
            <span className="w-20 text-sm text-muted">{LANG_NAME[lang]}</span><LangDot lang={lang} />{target}
            <AudioButton audioRef={`c:${concept.id}:${lang}`} lang={lang} text={lemma} label={`${lemma}, ${lang}`} size="compact" />
          </motion.div>
        </div>
        <p className="mt-3 text-sm text-ink-2">{note}</p>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-olive-text"><Check size={14} /> Contrast card added: {lemma} ↔ {sf.lemma}</p>
      </motion.div>
    );
  }
  const tone = r.verdict === "exact" || r.verdict === "accent" ? "bg-olive-tint" : r.verdict === "close" ? "bg-saffron-tint" : "bg-surface-2";
  let head: React.ReactNode;
  if (r.verdict === "exact") head = <>Exacto. <span className="word">{target}</span></>;
  else if (r.verdict === "accent") head = <>Right, mind the accent: <span lang={lang} className="word font-semibold">{r.expected}</span></>;
  else if (r.verdict === "close") {
    head = (
      <>Close. <span lang={lang} className="word font-semibold">{r.expected}</span> <span className="text-muted">(you typed <TypedDiff typed={answer} expected={closest(answer, [r.expected, ...r.accepted])} />)</span></>
    );
  } else head = <>It&apos;s <span lang={lang} className="word font-semibold">{r.expected}</span>.</>;
  return (
    <motion.div role="status" initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }} className={`rounded-lg p-4 text-[17px] leading-7 ${tone}`}>
      <div className="flex items-center gap-2">
        {(r.verdict === "exact" || r.verdict === "accent") && <Check size={18} className="text-olive-text" />}
        <div className="min-w-0 flex-1">{head}</div>
        <AudioButton audioRef={`c:${concept.id}:${lang}`} lang={lang} text={lemma} label={`${lemma}, ${lang}`} size="compact" />
      </div>
    </motion.div>
  );
}

/** One-time explainer shown the first time a sibling interference is caught. */
export function InterferenceExplainer({ show }: { show: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!show) return;
    try {
      if (!localStorage.getItem(LS)) {
        const t = window.setTimeout(() => {
          setOpen(true);
          localStorage.setItem(LS, "1");
        }, 2200);
        return () => window.clearTimeout(t);
      }
    } catch { /* ignore */ }
  }, [show]);
  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="Sibling interference">
      <p className="text-ink-2">Pont noticed you typed a real word from a sibling language. We call that <em>sibling interference</em>. It means your Romance core is working, just routing to the wrong exit. We&apos;ll drill the pair.</p>
      <Button className="mt-4 w-full" onClick={() => setOpen(false)}>Got it</Button>
    </Sheet>
  );
}
