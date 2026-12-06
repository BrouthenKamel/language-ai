import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import type { Example, Lang, Target } from "@/api/types";
import { ALL_LANGS } from "@/api/types";
import { AudioButton } from "@/components/ui/AudioButton";
import { InfoChip } from "@/components/ui/Chip";
import { LangDot, TXT } from "@/components/ui/LangDot";
import { cn } from "@/lib/cn";

export function Sentence({ ex, lang }: { ex: Example; lang: Target }) {
  const t = ex.text[lang];
  const h = ex.highlight[lang];
  if (!h) return <span lang={lang}>{t}</span>;
  return (
    <span lang={lang}>
      {t.slice(0, h.start)}
      <mark className={cn("bg-transparent font-semibold underline decoration-2 underline-offset-4 decoration-current/40", TXT[lang])}>{t.slice(h.start, h.end)}</mark>
      {t.slice(h.end)}
    </span>
  );
}

export function ExampleCard({ ex, focus, targets, known, defaultOpen }: { ex: Example; focus: Target; targets: Target[]; known: Lang[]; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  const order: Lang[] = [...targets, ...known.filter((k) => ALL_LANGS.includes(k))];
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="word max-w-[72ch] text-lg leading-7"><Sentence ex={ex} lang={focus} /></p>
          <p lang="en" className="mt-1 text-sm text-muted">{ex.text.en}</p>
        </div>
        <AudioButton audioRef={`x:${ex.id}:${focus}`} lang={focus} text={ex.text[focus]} label={`example, ${focus}`} size="compact" kind="sentence" />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <InfoChip tone="muted">{ex.register}</InfoChip>
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="ml-auto inline-flex items-center gap-1 text-[13px] font-medium text-muted hover:text-ink">
          All six <ChevronDown size={14} className={cn("transition", open && "rotate-180")} />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }} className="overflow-hidden">
            {order.map((l) => (
              <li key={l} className="flex items-start gap-3 border-t border-border py-2.5 first:mt-3">
                <LangDot lang={l} className="mt-1.5 w-10 shrink-0" />
                <span lang={l} dir={l === "ar" ? "rtl" : undefined} className={cn("flex-1 text-[15px]", l === "ar" ? "font-arabic text-lg text-right" : "word")}>
                  {l === "es" || l === "ca" || l === "it" ? <Sentence ex={ex} lang={l} /> : ex.text[l]}
                </span>
                {(l === "es" || l === "ca" || l === "it") && (
                  <AudioButton audioRef={`x:${ex.id}:${l}`} lang={l} text={ex.text[l]} label={`example, ${l}`} size="compact" kind="sentence" />
                )}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
