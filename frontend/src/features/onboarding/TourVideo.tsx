import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** The 1-minute tour. Autoplays muted and looping unless the user prefers reduced motion; then it shows the poster and a play button. */
export function TourVideo({ autoPlay = true, className = "" }: { autoPlay?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [reduced] = useState(reducedMotion);
  const [playing, setPlaying] = useState(false);
  const auto = autoPlay && !reduced;
  useEffect(() => {
    if (auto) void ref.current?.play?.()?.catch(() => undefined);
  }, [auto]);
  const play = () => void ref.current?.play?.()?.catch(() => undefined);
  return (
    <div className={`relative overflow-hidden rounded-lg border border-border bg-surface-2 ${className}`}>
      <video
        ref={ref}
        className="mx-auto block aspect-[390/844] max-h-[420px] w-full object-contain"
        poster="/onboarding/tour-poster.jpg"
        muted
        loop
        playsInline
        preload="metadata"
        controls
        autoPlay={auto}
        aria-label="One-minute tour of Pont"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      >
        <source src="/onboarding/tour.mp4" type="video/mp4" />
        <source src="/onboarding/tour.webm" type="video/webm" />
      </video>
      {!playing && (
        <button type="button" onClick={play} aria-label="Play the tour" className="absolute inset-0 grid place-items-center bg-black/10">
          <span className="grid size-14 place-items-center rounded-full bg-accent text-accent-on shadow-e2"><Play size={22} fill="currentColor" /></span>
        </button>
      )}
    </div>
  );
}

export function TourSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="The 1-minute tour">
      {open && <TourVideo className="max-w-[240px] mx-auto" />}
      <p className="mt-3 text-sm text-muted">See what you already know, compare all six languages, check new words, review a few minutes a day, rehearse real situations.</p>
    </Sheet>
  );
}
