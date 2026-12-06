import { motion, useReducedMotion } from "motion/react";
import type { CSSProperties, ReactNode } from "react";

export const FLIP_TRANSITION = { duration: 0.32, ease: [0.65, 0, 0.35, 1] } as const;

/** Layout (FLIP) wrapper for tri-form containers: reorder on phase switch. Instant under reduced motion. */
export function Flip({ children, className, dim, as = "div", style }: { children: ReactNode; className?: string; dim?: boolean; as?: "div" | "span" | "li"; style?: CSSProperties }) {
  const reduce = useReducedMotion();
  const M = as === "span" ? motion.span : as === "li" ? motion.li : motion.div;
  return (
    <M layout={!reduce} animate={{ opacity: dim ? 0.7 : 1 }} transition={reduce ? { duration: 0 } : FLIP_TRANSITION} className={className} style={style}>
      {children}
    </M>
  );
}
