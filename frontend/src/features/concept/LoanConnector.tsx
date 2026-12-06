import { useEffect, useLayoutEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { LoanMorph } from "@/lib/loan";

const key = (id: string) => `pont.sigB.${id}`;
const isDesktop = () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;

export interface LoanStage {
  /** highlight wipe on */
  on: boolean;
  /** SVG connector visible (desktop, first view only) */
  line: boolean;
  /** copy line visible */
  copy: boolean;
}

/** Signature B timeline: t200 wipe, t400 line draw (600ms), t1000 copy; fades out after 4s. Static final state on repeat views and reduced motion. */
export function useLoanStage(conceptId: string, active: boolean): LoanStage {
  const reduce = useReducedMotion();
  const [first] = useState(() => {
    try { return !localStorage.getItem(key(conceptId)); } catch { return false; }
  });
  const animate = active && first && !reduce;
  const [s, setS] = useState<LoanStage>({ on: !animate, line: false, copy: !animate });
  useEffect(() => {
    if (!active) return;
    try { localStorage.setItem(key(conceptId), "1"); } catch { /* ignore */ }
    if (!animate) return setS({ on: true, line: false, copy: true });
    const t = [
      window.setTimeout(() => setS((x) => ({ ...x, on: true })), 200),
      window.setTimeout(() => setS((x) => ({ ...x, line: isDesktop() })), 400),
      window.setTimeout(() => setS((x) => ({ ...x, copy: true })), 1000),
      window.setTimeout(() => setS((x) => ({ ...x, line: false })), 4000),
    ];
    const onScroll = () => { if (window.scrollY > 120) setS((x) => ({ ...x, line: false })); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { t.forEach(window.clearTimeout); window.removeEventListener("scroll", onScroll); };
  }, [active, animate, conceptId]);
  return s;
}

const visible = (sel: string): HTMLElement | null =>
  [...document.querySelectorAll<HTMLElement>(sel)].find((el) => el.getBoundingClientRect().width > 0) ?? null;

/** Overlay: a 1px saffron cubic from the Arabic article to the hero prefix. aria-hidden, pointer-events none. */
export function LoanLine({ show, container }: { show: boolean; container: React.RefObject<HTMLElement | null> }) {
  const [d, setD] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (!show) return;
    const measure = () => {
      const box = container.current?.getBoundingClientRect();
      const a = visible('[data-anchor="ar-article"]');
      const b = visible('[data-anchor="hero-prefix"]');
      if (!box || !a || !b) return setD(null);
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const x1 = ra.left + ra.width / 2 - box.left, y1 = ra.bottom - box.top;
      const x2 = rb.left + rb.width / 2 - box.left, y2 = rb.bottom - box.top;
      const sag = Math.max(y1, y2) + 48;
      setD(`M ${x1} ${y1} C ${x1} ${sag}, ${x2} ${sag}, ${x2} ${y2}`);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [show, container]);
  return (
    <AnimatePresence>
      {show && d && (
        <motion.svg key="loan-line" aria-hidden className="pointer-events-none absolute inset-0 z-10 hidden size-full overflow-visible lg:block" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <motion.path d={d} fill="none" stroke="var(--saffron)" strokeWidth={1} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} />
        </motion.svg>
      )}
    </AnimatePresence>
  );
}

/** Inline equation: al- + zayt → a·ceite, with the article and prefix highlighted. */
export function LoanEquation({ morph, on, className }: { morph: LoanMorph; on: boolean; className?: string }) {
  return (
    <span className={className} translate="no">
      <span className="loan-hl px-0.5" data-on={on}>al-</span>
      <span> + {morph.stem} → </span>
      <span className="loan-hl px-0.5" data-on={on}>{morph.prefix}</span>·{morph.rest}
    </span>
  );
}

export function LoanCopy({ morph, lemma, show }: { morph: LoanMorph; lemma: string; show: boolean }) {
  return (
    <motion.p initial={false} animate={{ opacity: show ? 1 : 0 }} transition={{ duration: 0.2 }} className="mt-2 text-sm text-ink-2">
      The <em className="word">{morph.prefix}-</em> in <em className="word">{lemma}</em> is the Arabic article <em className="word">al-</em>.
    </motion.p>
  );
}
