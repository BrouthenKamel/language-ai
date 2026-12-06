import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import type { ConceptSummary, Target, TransferLabel } from "@/api/types";
import { useHotkeys } from "@/hooks/useHotkeys";
import { ConceptRow } from "./ConceptRow";

/** Rows with j/k/arrow selection and Enter to open. */
export function ConceptRows({ items, focus, targets }: { items: ConceptSummary[]; focus: Target; targets: Target[] }) {
  const nav = useNavigate();
  const [sel, setSel] = useState(-1);
  useEffect(() => setSel(-1), [items]);
  const move = (d: number) => setSel((s) => Math.max(0, Math.min(items.length - 1, s + d)));
  useHotkeys({
    j: () => move(1), k: () => move(-1), ArrowDown: () => move(1), ArrowUp: () => move(-1),
    Enter: () => { const c = items[sel]; if (c) nav(`/concept/${c.id}`); },
  });
  return (
    <div>
      {items.map((c, i) => <ConceptRow key={c.id} c={c} focus={focus} targets={targets} selected={i === sel} />)}
    </div>
  );
}

export const LABELS: { v: TransferLabel; t: string }[] = [
  { v: "free", t: "Free" }, { v: "bridge", t: "Bridge" }, { v: "new", t: "New" }, { v: "trap", t: "Trap" },
];
