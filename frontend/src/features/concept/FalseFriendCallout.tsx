import { TriangleAlert } from "lucide-react";
import type { FalseFriend, Target } from "@/api/types";
import { InfoChip } from "@/components/ui/Chip";
import { LangDot } from "@/components/ui/LangDot";

export function FalseFriendCallout({ ff, compact, focus }: { ff: FalseFriend; compact?: boolean; focus?: Target }) {
  // Framed from the lead language: the trap word is in the focus language, so contrast it with the right word (the hero),
  // not with the look-alike from another language.
  const fromFocus = focus !== undefined && focus === ff.lang;
  return (
    <div className="rounded-lg border border-danger/30 bg-danger-tint p-4" role="note">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.06em] text-danger uppercase">
        <TriangleAlert size={16} /> False friend
        {ff.severity === 3 && <InfoChip tone="danger" className="ml-auto normal-case">High embarrassment risk</InfoChip>}
      </div>
      <p className="word text-xl leading-7">
        <span lang={ff.lang}>{ff.word}</span> <span className="text-danger">≠</span>{" "}
        {fromFocus ? <span lang={ff.lang}>{ff.sayInstead}</span> : <span lang={ff.looksLikeLang}>{ff.looksLike}</span>}
      </p>
      <p className="mt-1 text-sm text-ink-2">
        {fromFocus ? (
          <><em lang={ff.lang} className="word">{ff.word}</em> means <em>{ff.realMeaningEn}</em>, not the look-alike <span lang={ff.looksLikeLang} className="word">{ff.looksLike}</span> · say <strong lang={ff.lang}>{ff.sayInstead}</strong> instead</>
        ) : (
          <><LangDot lang={ff.lang} /> means <em>{ff.realMeaningEn}</em> · say <strong lang={ff.lang}>{ff.sayInstead}</strong> instead</>
        )}
      </p>
      {!compact && (
        <div className="mt-3 space-y-1 text-[15px]">
          <p lang={ff.lang} className="word text-ink-2 line-through">{ff.trapSentence}</p>
          <p lang={ff.lang} className="word">{ff.correctSentence}</p>
        </div>
      )}
    </div>
  );
}
