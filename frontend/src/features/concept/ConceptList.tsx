import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import type { ConceptSummary, Target, TransferLabel } from "@/api/types";
import { useHotkeys } from "@/hooks/useHotkeys";
import { ConceptRow, ConceptRowsHeader } from "./ConceptRow";

/** Rows with j/k/arrow selection and Enter to open. */
export function ConceptRows({ items, focus, targets, headerTop }: { items: ConceptSummary[]; focus: Target; targets: Target[]; headerTop?: string | false }) {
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
      {headerTop !== false && <ConceptRowsHeader focus={focus} targets={targets} top={headerTop} />}
      {items.map((c, i) => <ConceptRow key={c.id} c={c} focus={focus} targets={targets} selected={i === sel} />)}
    </div>
  );
}

export const LABELS: { v: TransferLabel; t: string }[] = [
  { v: "free", t: "Readable" }, { v: "bridge", t: "Bridge" }, { v: "new", t: "New" }, { v: "trap", t: "Trap" },
];
