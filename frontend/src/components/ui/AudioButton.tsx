import { Volume2 } from "lucide-react";
import type { Lang } from "@/api/types";
import { useAudio } from "@/hooks/useAudio";
import { cn } from "@/lib/cn";

const SIZE = { compact: 32, md: 40, lg: 56, xl: 96 } as const;

export function AudioButton({
  audioRef, lang, text, label, size = "md", kind = "word", className,
}: { audioRef: string; lang: Lang; text?: string; label: string; size?: keyof typeof SIZE; kind?: "word" | "sentence"; className?: string }) {
  const a = useAudio();
  const playing = a.playing === audioRef;
  const loading = a.loading === audioRef;
  const px = SIZE[size];
  const fb = playing && a.fallback === audioRef;
  return (
    <button
      type="button"
      aria-label={`Play ${label}`}
      aria-pressed={playing}
      title={fb ? "Device voice (premium audio not cached)" : undefined}
      onClick={(e) => {
        e.stopPropagation();
        if (playing) return a.stop();
        void a.play(audioRef, { lang, text, kind });
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        a.setSpeed(0.75);
        void a.play(audioRef, { lang, text, kind });
      }}
      style={{ width: px, height: px }}
      className={cn(
        "relative inline-grid shrink-0 place-items-center rounded-full transition duration-[120ms] active:scale-[0.95]",
        playing ? "bg-accent-tint text-accent-text" : "bg-surface-2 text-ink-2 hover:bg-surface-3",
        className,
      )}
    >
      {loading && (
        <span className="absolute inset-0 rounded-full border-2 border-accent border-t-transparent" style={{ animation: "spin 800ms linear infinite" }} />
      )}
      {playing ? (
        <span className="flex h-3.5 items-end gap-[2px]" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className="eq-bar w-[3px] rounded-full bg-accent-text" style={{ height: "100%", animationDelay: `${i * 150}ms` }} />
          ))}
        </span>
      ) : (
        <Volume2 size={px >= 56 ? 24 : px >= 40 ? 18 : 16} />
      )}
      {fb && <span className="absolute top-0 right-0 size-1.5 rounded-full bg-saffron" />}
    </button>
  );
}
