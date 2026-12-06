import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { FLIP_TRANSITION } from "@/components/ui/Flip";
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

type Pt = { x: number; y: number };
const bez = (p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt => {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
};

/** True when the sampled curve (viewport coords) crosses any card that does not own an endpoint. */
function crossesCards(pts: Pt[], ends: HTMLElement[]): boolean {
  const cards = [...document.querySelectorAll<HTMLElement>("main .rounded-lg, main [role='note']")].filter(
    (c) => c.getBoundingClientRect().width > 0 && !ends.some((e) => c.contains(e)),
  );
  return cards.some((c) => {
    const r = c.getBoundingClientRect();
    return pts.some((p) => p.x > r.left + 2 && p.x < r.right - 2 && p.y > r.top + 2 && p.y < r.bottom - 2);
  });
}

/**
 * Overlay: a 1px saffron cubic from the Arabic article to the hero prefix. aria-hidden, pointer-events none.
 * Re-measured on resize (ResizeObserver), on layout/phase change and after the FLIP reorder settles; hidden while
 * the reorder animates; drawn only when both endpoints are visible and the curve crosses no unrelated card
 * (otherwise the inline equation in the Al-Andalus card is the only expression).
 */
export function LoanLine({ show, container, layoutKey }: { show: boolean; container: React.RefObject<HTMLElement | null>; layoutKey: string }) {
  const reduce = useReducedMotion();
  const [d, setD] = useState<string | null>(null);
  const [settled, setSettled] = useState(true);
  const first = useRef(true);

  // Hide while the FLIP reorder runs; settle after its duration (instantly under reduced motion).
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    setD(null);
    if (reduce) return setSettled(true);
    setSettled(false);
    const t = window.setTimeout(() => setSettled(true), (FLIP_TRANSITION.duration + 0.12) * 1000);
    return () => window.clearTimeout(t);
  }, [layoutKey, reduce]);

  useLayoutEffect(() => {
    if (!show || !settled) return setD(null);
    const measure = () => {
      const box = container.current?.getBoundingClientRect();
      const a = isDesktop() ? visible('[data-anchor="ar-article"]') : null;
      const b = isDesktop() ? visible('[data-anchor="hero-prefix"]') : null;
      if (!box || !a || !b) return setD(null);
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const A = { x: ra.left + ra.width / 2, y: ra.bottom };
      const B = { x: rb.left + rb.width / 2, y: rb.bottom };
      const sag = Math.max(A.y, B.y) + 48;
      const c1 = { x: A.x, y: sag }, c2 = { x: B.x, y: sag };
      const pts = Array.from({ length: 41 }, (_, i) => bez(A, c1, c2, B, i / 40));
      if (B.x >= A.x || crossesCards(pts, [a, b])) return setD(null);
      setD(`M ${A.x - box.left} ${A.y - box.top} C ${c1.x - box.left} ${c1.y - box.top}, ${c2.x - box.left} ${c2.y - box.top}, ${B.x - box.left} ${B.y - box.top}`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (container.current) ro.observe(container.current);
    ro.observe(document.body);
    window.addEventListener("resize", measure);
    document.addEventListener("transitionend", measure, true);
    document.addEventListener("animationend", measure, true);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
      document.removeEventListener("transitionend", measure, true);
      document.removeEventListener("animationend", measure, true);
    };
  }, [show, settled, container, layoutKey]);
  return (
    <AnimatePresence>
      {show && settled && d && (
        <motion.svg key="loan-line" aria-hidden className="pointer-events-none absolute inset-0 z-10 hidden size-full overflow-visible lg:block" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.2 }}>
          <motion.path d={d} fill="none" stroke="var(--saffron)" strokeWidth={1} initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduce ? 0 : 0.6, ease: [0.2, 0.8, 0.2, 1] }} />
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
