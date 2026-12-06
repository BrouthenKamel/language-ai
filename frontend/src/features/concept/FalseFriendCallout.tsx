import { TriangleAlert } from "lucide-react";
import type { FalseFriend } from "@/api/types";
import { InfoChip } from "@/components/ui/Chip";
import { LangDot } from "@/components/ui/LangDot";

export function FalseFriendCallout({ ff, compact }: { ff: FalseFriend; compact?: boolean }) {
  return (
    <div className="rounded-lg border border-danger/30 bg-danger-tint p-4" role="note">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.06em] text-danger uppercase">
        <TriangleAlert size={16} /> False friend
        {ff.severity === 3 && <InfoChip tone="danger" className="ml-auto normal-case">High embarrassment risk</InfoChip>}
      </div>
      <p className="word text-xl leading-7">
        <span lang={ff.lang}>{ff.word}</span> <span className="text-danger">≠</span>{" "}
        <span lang={ff.looksLikeLang}>{ff.looksLike}</span>
      </p>
      <p className="mt-1 text-sm text-ink-2">
        <LangDot lang={ff.lang} /> means <em>{ff.realMeaningEn}</em> · say <strong lang={ff.lang}>{ff.sayInstead}</strong> instead
      </p>
      {!compact && (
        <div className="mt-3 space-y-1 text-[15px]">
          <p lang={ff.lang} className="word text-muted line-through">{ff.trapSentence}</p>
          <p lang={ff.lang} className="word">{ff.correctSentence}</p>
        </div>
      )}
    </div>
  );
}
