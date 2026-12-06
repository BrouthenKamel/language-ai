import { useCallback, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { fetchAudio, qk } from "@/api/hooks";
import type { AudioResult, Lang } from "@/api/types";
import { useToast } from "@/features/shell/Toasts";

// ---- tiny external store: one voice at a time, shared speed
interface AudioState {
  playing: string | null;
  loading: string | null;
  speed: 1 | 0.75;
}
let store: AudioState = { playing: null, loading: null, speed: 1 };
const subs = new Set<() => void>();
const set = (p: Partial<AudioState>) => {
  store = { ...store, ...p };
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f));
let el: HTMLAudioElement | null = null;
let token = 0;

export function stopAudio() {
  token++;
  el?.pause();
  set({ playing: null, loading: null });
}

/** What the user sees when ElevenLabs audio can't be produced. There is no device-voice fallback. */
const REASONS: Record<NonNullable<AudioResult["reason"]>, string> = {
  budget: "Monthly audio credit budget reached. Voice is paused until the 1st.",
  quota: "ElevenLabs credits are used up or the API key was rejected. No audio was generated.",
  error: "The voice service failed. No credits were used. Try again.",
  disabled: "Audio isn't available: ElevenLabs isn't configured for this language.",
  not_cached: "Audio isn't available yet.",
};

export interface PlayOpts {
  lang: Lang;
  /** Autoplay: same path as a tap (always ElevenLabs), kept for call-site clarity. */
  auto?: boolean;
  /** @deprecated unused: every clip is ElevenLabs, guarded by the server's monthly budget. */
  kind?: "word" | "sentence";
  /** @deprecated unused: no client-side speech synthesis. */
  text?: string;
}

export function useAudio() {
  const qc = useQueryClient();
  const toast = useToast();
  const s = useSyncExternalStore(subscribe, () => store);

  const play = useCallback(
    async (ref: string, _o: PlayOpts) => {
      const my = ++token;
      el?.pause();
      set({ loading: ref, playing: null });
      let res: AudioResult | null = null;
      let failure: string | null = null;
      try {
        const r: AudioResult = await qc.fetchQuery({
          queryKey: qk.audio(ref, true),
          queryFn: () => fetchAudio(ref, true),
          staleTime: 10 * 60_000,
        });
        res = r;
        if (!r.url) failure = REASONS[r.reason ?? "error"];
      } catch {
        failure = "Couldn't reach the audio service. Check your connection.";
      }
      if (my !== token) return;
      const fail = (msg: string) => {
        qc.removeQueries({ queryKey: qk.audio(ref, true), exact: true }); // let the next tap retry
        set({ playing: null, loading: null });
        toast(msg, "error");
      };
      const url = res?.url;
      if (failure || !url) return fail(failure ?? REASONS.error);
      const finish = () => {
        if (my === token) set({ playing: null, loading: null });
      };
      el = el ?? new Audio();
      el.src = url;
      el.playbackRate = store.speed;
      el.onended = finish;
      el.onerror = () => {
        if (my === token) fail("The audio file failed to load.");
      };
      set({ playing: ref, loading: null });
      el.play().catch((e: unknown) => {
        // autoplay blocked by the browser is not an error worth shouting about
        if (e instanceof DOMException && e.name === "NotAllowedError") finish();
        else if (my === token) fail("The audio couldn't be played.");
      });
    },
    [qc, toast],
  );

  return {
    play,
    stop: stopAudio,
    playing: s.playing,
    loading: s.loading,
    speed: s.speed,
    setSpeed: (v: 1 | 0.75) => {
      set({ speed: v });
      if (el) el.playbackRate = v;
    },
    toggleSpeed: () => {
      const v = store.speed === 1 ? 0.75 : 1;
      set({ speed: v });
      if (el) el.playbackRate = v;
    },
  };
}
