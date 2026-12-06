import type { Lang } from "@/api/types";
import { LangDot } from "@/components/ui/LangDot";
import { cn } from "@/lib/cn";
import { isRomance, KNOWN_LANGS, PRESETS, presetFor, sortLangs, TARGET_LANGS, toggleLang } from "@/lib/parallel";

function Chip({ lang, on, onClick }: { lang: Lang; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 min-w-[56px] items-center justify-center gap-1 rounded-[8px] border px-3 transition duration-[120ms] lg:h-8",
        on ? "border-border-strong bg-surface text-ink shadow-e1" : "border-transparent bg-surface-2 text-faint hover:bg-surface-3",
      )}
    >
      <LangDot variant="flag" lang={lang} />
    </button>
  );
}

/** Choose which of the six languages to compare. "I know" and "I'm learning" are grouped; presets set the whole selection. */
export function LangSelector({
  value, onChange, anchor, onAnchor, className,
}: { value: Lang[]; onChange: (l: Lang[]) => void; anchor?: Lang | null; onAnchor?: (l: Lang) => void; className?: string }) {
  const active = presetFor(value);
  const romance = sortLangs(value).filter(isRomance);
  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <div role="group" aria-label="I know" className="flex items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold tracking-[0.06em] text-muted uppercase">I know</span>
          {KNOWN_LANGS.map((l) => <Chip key={l} lang={l} on={value.includes(l)} onClick={() => onChange(toggleLang(value, l))} />)}
        </div>
        <div role="group" aria-label="I'm learning" className="flex items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold tracking-[0.06em] text-muted uppercase">I&apos;m learning</span>
          {TARGET_LANGS.map((l) => <Chip key={l} lang={l} on={value.includes(l)} onClick={() => onChange(toggleLang(value, l))} />)}
        </div>
      </div>
      <div role="group" aria-label="Presets" className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={active === p.id}
            onClick={() => onChange(p.langs)}
            className={cn(
              "inline-flex h-7 items-center rounded-[6px] px-2.5 text-[13px] font-medium transition duration-[120ms]",
              active === p.id ? "bg-ink text-paper" : "bg-surface-2 text-ink-2 hover:bg-surface-3",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      {onAnchor && romance.length > 1 && (
        <div role="radiogroup" aria-label="Compare against" className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold tracking-[0.06em] text-muted uppercase">Compare letters against</span>
          {romance.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={anchor === l}
              onClick={() => onAnchor(l)}
              className={cn(
                "inline-flex h-7 items-center rounded-[6px] px-2.5 text-[13px] font-semibold uppercase transition duration-[120ms]",
                anchor === l ? "bg-ink text-paper" : "bg-surface-2 text-ink-2 hover:bg-surface-3",
              )}
            >
              {l}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
