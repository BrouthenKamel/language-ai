import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Link, useNavigate } from "react-router";
import { useConcepts, useProgress, useStartFirst72 } from "@/api/hooks";
import type { Known, Target } from "@/api/types";
import { LangDot } from "@/components/ui/LangDot";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/features/shell/Toasts";

const NAME: Record<Target, string> = { es: "Spanish", ca: "Catalan", it: "Italian" };

/** Count up once the element is on screen (instantly under reduced motion). */
function useCountUp(target: number, reduce: boolean | null) {
  const ref = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(reduce ? target : 0);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && setSeen(true), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (reduce) {
      setN(target);
      return;
    }
    if (!seen) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 1200);
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, reduce, seen]);
  return { ref, n };
}

/** Signature moment A: "You can already read N% of Spanish." */
export function SignatureA({ lang, cta = true, caption = "Before your first lesson", delta }: { lang: Target; cta?: boolean; caption?: string; delta?: string }) {
  const reduce = useReducedMotion();
  const nav = useNavigate();
  const toast = useToast();
  const start = useStartFirst72();
  const { data } = useProgress();
  const lp = data?.byLang[lang];
  const free = useConcepts({ lang, label: "free", limit: 500 }, !!data && !lp?.viaCounts);
  const pct = Math.round(lp?.freeWordsPct ?? 0);
  const readable = lp?.readablePct ?? pct + Math.round(lp?.bridgeWordsPct ?? 0);
  const bridge = Math.max(0, readable - pct);
  const { ref, n } = useCountUp(pct, reduce);
  const items = free.data?.items ?? [];
  const by: Record<Known, number> = { fr: lp?.viaCounts?.fr ?? 0, en: lp?.viaCounts?.en ?? 0, ar: lp?.viaCounts?.ar ?? 0 };
  for (const c of lp?.viaCounts ? [] : items) {
    const v = c.transfer[lang].via;
    if (v === "fr" || v === "en" || v === "ar") by[v]++;
  }
  const total = Math.max(1, by.fr + by.en + by.ar);
  const d = (s: number) => (reduce ? 0 : s);
  const begin = () =>
    start.mutate(lang, {
      onSuccess: (r) => {
        toast(`${r.created} cards added`, "success");
        nav("/study");
      },
      onError: () => toast("Couldn't add the words. Try again.", "error"),
    });
  return (
    <section ref={ref} className="rounded-xl border border-border bg-surface p-6 text-center lg:p-8">
      <motion.div initial={{ opacity: reduce ? 1 : 0 }} animate={{ opacity: 1 }} className="mb-5 text-xs font-semibold tracking-[0.06em] text-muted uppercase">{caption}</motion.div>
      <ProgressRing pct={pct} extra={bridge} size={120} label={`${pct}% of ${NAME[lang]} readable at sight${bridge ? `, ${readable}% with one rule or anchor` : ""}`}>
        <span className="tnum font-serif text-[40px] leading-none" style={{ fontVariationSettings: '"opsz" 96' }}>{n}<span className="text-xl">%</span></span>
      </ProgressRing>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(1.2) }} className="mx-auto mt-5 max-w-[36ch] text-[17px] leading-7 text-ink-2">
        of everyday {NAME[lang]} you can read at sight.
        {bridge > 0 && <> <strong className="tnum font-semibold text-sea-text">{readable}%</strong> with one rule or anchor.</>}
      </motion.p>
      {delta && <p className="mt-2 text-sm font-medium text-olive-text">{delta}</p>}
      <div className="mx-auto mt-5 w-full max-w-[300px] space-y-2">
        {(["fr", "en", "ar"] as const).map((k, i) => (
          <motion.div key={k} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(1.5 + i * 0.08) }} className="flex items-center gap-3">
            <LangDot lang={k} className="w-10" />
            <div className="h-1.5 flex-1 rounded-full bg-surface-3">
              <motion.div className="h-full rounded-full bg-olive" initial={{ width: 0 }} animate={{ width: `${(by[k] / total) * 100}%` }} transition={{ delay: d(1.5 + i * 0.08), duration: d(0.6), ease: [0.2, 0.8, 0.2, 1] }} />
            </div>
            <span className="tnum w-16 text-right text-xs text-muted">{by[k]} words</span>
          </motion.div>
        ))}
      </div>
      {cta && (
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button size="lg" className="w-full sm:w-auto" loading={start.isPending} onClick={begin}>Start with First 72 hours: add 10 words</Button>
          <Link to="/triage"><Button size="lg" variant="secondary" className="w-full">Prove it: triage 30 words</Button></Link>
        </div>
      )}
    </section>
  );
}
