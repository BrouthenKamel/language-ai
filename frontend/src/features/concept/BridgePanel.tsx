import { Link } from "react-router";
import type { ConceptDetail, Known, Target } from "@/api/types";
import { LangDot } from "@/components/ui/LangDot";
import { Arch } from "@/components/ui/Icons";
import { Word } from "@/components/ui/Word";
import { cn } from "@/lib/cn";

export function RuleChip({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <Link to={`/lab/rules/${id}`} className="inline-flex h-6 items-center rounded-[6px] bg-sea-tint px-2 font-mono text-xs font-medium text-sea-text hover:underline">
      {children}
    </Link>
  );
}

export function bestVia(c: ConceptDetail, focus: Target) {
  return c.transfer[focus].via;
}

export function BridgePanel({ c, focus, targets, vocalized, className }: { c: ConceptDetail; focus: Target; targets: Target[]; vocalized: boolean; className?: string }) {
  const via = bestVia(c, focus);
  const order: Known[] = ["fr", "en", "ar"];
  const rows = [...order].sort((a, b) => (a === via ? -1 : b === via ? 1 : 0));
  return (
    <section className={className}>
      <h2 className="mb-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase">You already know</h2>
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        {rows.map((k) => {
          const top = k === via;
          const bridged = targets.filter(
            (t) => c.transfer[t].via === k || c.links.some((l) => ((l.a === k && l.b === t) || (l.b === k && l.a === t)) && (l.type === "cognate" || l.type === "loan" || l.type === "partial_cognate")),
          );
          const note = top ? (c.links.find((l) => (l.a === k || l.b === k) && l.note && l.type !== "false_friend")?.note ?? null) : null;
          const rules = c.ruleMatches.filter((r) => r.fromLang === k);
          const f = c.forms[k];
          return (
            <div key={k} className={cn("border-b border-border px-4 py-3 last:border-b-0", top && "bg-sea-tint")}>
              <div className="flex items-center gap-3">
                <LangDot lang={k} className="w-10" />
                <Word lang={k} lemma={f.lemma} vocalized={vocalized ? f.vocalized : null} article={f.article} className={cn(k === "ar" ? "text-[22px] leading-9" : "text-lg")} />
                {bridged.length > 0 && (
                  <span className={cn("ml-auto flex min-w-0 items-center gap-2 text-sm", top ? "text-sea-text" : "text-muted")}>
                    <Arch size={14} />
                    <span className="truncate">
                      {bridged.map((t, i) => (
                        <span key={t} lang={t} className="word">{i > 0 && " · "}{c.forms[t].lemma}</span>
                      ))}
                    </span>
                  </span>
                )}
              </div>
              {(note || rules.length > 0) && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-[52px]">
                  {note && <span className="text-sm text-ink-2">{note}</span>}
                  {rules.map((r) => (
                    <RuleChip key={r.ruleId} id={r.ruleId}>{r.title.split(" ").slice(0, 3).join(" ")}</RuleChip>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
