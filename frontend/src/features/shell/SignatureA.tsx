import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Link } from "react-router";
import { useConcepts, useProgress } from "@/api/hooks";
import type { Known, Target } from "@/api/types";
import { LangDot } from "@/components/ui/LangDot";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Button } from "@/components/ui/Button";

const NAME: Record<Target, string> = { es: "Spanish", ca: "Catalan", it: "Italian" };

/** Signature moment A: "You can already read N% of Spanish." */
export function SignatureA({ lang, cta = true }: { lang: Target; cta?: boolean }) {
  const reduce = useReducedMotion();
  const { data } = useProgress();
  const concepts = useConcepts({ lang, limit: 500 });
  const pct = data?.byLang[lang].freeWordsPct ?? 0;
  const [n, setN] = useState(reduce ? pct : 0);
  useEffect(() => {
    if (reduce) {
      setN(pct);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 1200);
      setN(Math.round(pct * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pct, reduce]);
  const items = (concepts.data?.items ?? []).filter((c) => c.transfer[lang].label === "free");
  const by: Record<Known, number> = { fr: 0, en: 0, ar: 0 };
  for (const c of items) {
    const v = c.transfer[lang].via;
    if (v === "fr" || v === "en" || v === "ar") by[v]++;
  }
  const max = Math.max(1, ...Object.values(by));
  const d = (s: number) => (reduce ? 0 : s);
  return (
    <section className="rounded-xl border border-border bg-surface p-8 text-center">
      <motion.div initial={{ opacity: reduce ? 1 : 0 }} animate={{ opacity: 1 }} className="mb-5 text-xs font-semibold tracking-[0.06em] text-muted uppercase">Before your first lesson</motion.div>
      <ProgressRing pct={pct} size={120} label={`${pct}% of ${NAME[lang]} readable`}>
        <span className="tnum font-serif text-[40px] leading-none" style={{ fontVariationSettings: '"opsz" 96' }}>{n}<span className="text-xl">%</span></span>
      </ProgressRing>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(1.2) }} className="mx-auto mt-5 max-w-[34ch] text-[17px] leading-7 text-ink-2">
        of everyday {NAME[lang]} is already readable to you, thanks to French, English and Arabic.
      </motion.p>
      <div className="mx-auto mt-5 w-full max-w-[280px] space-y-2">
        {(["fr", "en", "ar"] as const).map((k, i) => (
          <motion.div key={k} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(1.5 + i * 0.08) }} className="flex items-center gap-3">
            <LangDot lang={k} className="w-10" />
            <div className="h-1.5 flex-1 rounded-full bg-surface-3">
              <motion.div className="h-full rounded-full bg-olive" initial={{ width: 0 }} animate={{ width: `${(by[k] / max) * 100}%` }} transition={{ delay: d(1.5 + i * 0.08), duration: d(0.6), ease: [0.2, 0.8, 0.2, 1] }} />
            </div>
            <span className="tnum w-6 text-right text-xs text-muted">{by[k]}</span>
          </motion.div>
        ))}
      </div>
      {cta && (
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link to="/triage"><Button size="lg" className="w-full">Prove it: triage 30 words</Button></Link>
          <Link to="/pack/first_72h"><Button size="lg" variant="secondary" className="w-full">Browse the 72-hour pack</Button></Link>
        </div>
      )}
    </section>
  );
}
