import type { Example, Lang } from "@/api/types";
import { AudioButton } from "@/components/ui/AudioButton";
import { InfoChip } from "@/components/ui/Chip";
import { LangDot } from "@/components/ui/LangDot";
import { Sentence } from "@/features/concept/ExampleCard";
import { cn } from "@/lib/cn";
import { useLangOrder } from "@/hooks/useLangOrder";
import { isTargetLang } from "@/lib/parallel";

/** Each example as an aligned stack: one line per selected language, the target word marked in ES/CA/IT. Audio for targets only. */
export function ParallelSentences({ examples, langs }: { examples: Example[]; langs: Lang[] }) {
  const shown = useLangOrder(langs);
  return (
    <div className="space-y-3">
      {examples.map((ex) => (
        <div key={ex.id} className="rounded-lg border border-border bg-surface px-4 py-1">
          <ul>
            {shown.map((l) => (
              <li key={l} className="flex items-start gap-3 border-b border-border py-2.5 last:border-b-0">
                <LangDot variant="flag" lang={l} className="mt-2 w-10 shrink-0" />
                <span
                  lang={l}
                  dir={l === "ar" ? "rtl" : undefined}
                  className={cn("min-w-0 flex-1", l === "ar" ? "font-arabic text-lg leading-[30px]" : "word text-[17px] leading-7")}
                >
                  {isTargetLang(l) ? <Sentence ex={ex} lang={l as "es" | "ca" | "it"} /> : ex.text[l]}
                </span>
                {isTargetLang(l) && (
                  <AudioButton audioRef={`x:${ex.id}:${l}`} lang={l} text={ex.text[l]} label={`example, ${l}`} size="compact" kind="sentence" />
                )}
              </li>
            ))}
          </ul>
          <div className="pb-2"><InfoChip tone="muted">{ex.register}</InfoChip></div>
        </div>
      ))}
    </div>
  );
}
