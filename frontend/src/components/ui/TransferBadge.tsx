import { CheckCheck, Sparkle, TriangleAlert } from "lucide-react";
import type { Transfer, TransferLabel } from "@/api/types";
import { cn } from "@/lib/cn";
import { Arch } from "./Icons";

const CFG: Record<TransferLabel, { cls: string; text: string }> = {
  free: { cls: "bg-olive-tint text-olive-text", text: "Free" },
  bridge: { cls: "bg-sea-tint text-sea-text", text: "Bridge" },
  new: { cls: "bg-surface-2 text-muted", text: "New" },
  trap: { cls: "bg-danger-tint text-danger border border-danger", text: "Trap" },
};
const Icon = ({ l }: { l: TransferLabel }) =>
  l === "free" ? <CheckCheck size={12} /> : l === "bridge" ? <Arch size={12} /> : l === "new" ? <Sparkle size={12} /> : <TriangleAlert size={12} />;

export function TransferBadge({ transfer, score, compact, className }: { transfer: Transfer; score?: boolean; compact?: boolean; className?: string }) {
  const c = CFG[transfer.label];
  return (
    <span
      title={`${c.text} · ${transfer.score}`}
      className={cn(
        "inline-flex h-[22px] shrink-0 items-center gap-1 rounded-full text-xs font-semibold",
        compact ? "w-[22px] justify-center" : "px-2",
        c.cls,
        className,
      )}
    >
      <Icon l={transfer.label} />
      {!compact && c.text}
      {score && !compact && <span className="tnum font-medium opacity-70">· {transfer.score}</span>}
      {compact && <span className="sr-only">{c.text}</span>}
    </span>
  );
}
