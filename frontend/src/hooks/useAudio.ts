import { useCallback, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { fetchAudio, qk } from "@/api/hooks";
import type { Lang } from "@/api/types";
import { DEFAULT_SETTINGS } from "./useSettings";
import { useSettings } from "./useSettings";

export const BCP47: Record<Lang, string> = {
  es: "es-ES", ca: "ca-ES", it: "it-IT", fr: "fr-FR", en: "en-GB", ar: "ar-SA",
};

// ---- tiny external store: one voice at a time, shared speed
interface AudioState {
  playing: string | null;
  loading: string | null;
  fallback: string | null;
  speed: 1 | 0.75;
}
let store: AudioState = { playing: null, loading: null, fallback: null, speed: 1 };
const subs = new Set<() => void>();
const set = (p: Partial<AudioState>) => {
  store = { ...store, ...p };
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f));
let el: HTMLAudioElement | null = null;
let token = 0;

export function pickVoice(lang: Lang, voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const code = BCP47[lang].toLowerCase();
  const base = lang;
  const scored = voices
    .filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(base))
    .map((v) => {
      const vl = v.lang.toLowerCase().replace("_", "-");
      let s = vl === code ? 10 : 0;
      if (/natural|premium|enhanced|neural/i.test(v.name)) s += 6;
      if (/google/i.test(v.name)) s += 3;
      if (!v.localService) s += 1;
      if (v.default) s += 1;
      return { v, s };
    })
    .sort((a, b) => b.s - a.s);
  return scored[0]?.v ?? null;
}

function speak(text: string, lang: Lang, speed: number, id: string, done: () => void) {
  if (!("speechSynthesis" in window)) return done();
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = BCP47[lang];
  u.rate = speed;
  const v = pickVoice(lang, window.speechSynthesis.getVoices());
  if (v) u.voice = v;
  u.onend = done;
  u.onerror = done;
  set({ playing: id, fallback: id });
  window.speechSynthesis.speak(u);
}

export function stopAudio() {
  token++;
  el?.pause();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  set({ playing: null, loading: null });
}

export interface PlayOpts {
  lang: Lang;
  /** "word" taps may spend budget; "sentence" only if premiumAudioForSentences. */
  kind?: "word" | "sentence";
  /**
   * Autoplay. Words still use premium audio (cheap, within the server budget guard);
   * sentences only if premiumAudioForSentences. Autoplay never falls back to the
   * device voice: a wrong-accent voice is worse than silence.
   */
  auto?: boolean;
  /** Text used by the browser voice if the server doesn't return any. */
  text?: string;
}

export function useAudio() {
  const qc = useQueryClient();
  const { settings } = useSettings();
  const s = useSyncExternalStore(subscribe, () => store);
  const premium = settings.premiumAudioForSentences ?? DEFAULT_SETTINGS.premiumAudioForSentences;

  const play = useCallback(
    async (ref: string, o: PlayOpts) => {
      const my = ++token;
      el?.pause();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      const generate = o.kind === "sentence" ? premium : true;
      set({ loading: ref, playing: null });
      let res;
      try {
        res = await qc.fetchQuery({
          queryKey: qk.audio(ref, generate),
          queryFn: () => fetchAudio(ref, generate),
          staleTime: generate ? 10 * 60_000 : 20_000,
        });
      } catch {
        res = null;
      }
      if (my !== token) return;
      const finish = () => {
        if (my === token) set({ playing: null, loading: null });
      };
      if (res?.url) {
        el = el ?? new Audio();
        el.src = res.url;
        el.playbackRate = store.speed;
        el.onended = finish;
        el.onerror = () => (o.auto ? finish() : speak(res.text, o.lang, store.speed, ref, finish));
        set({ playing: ref, loading: null, fallback: null });
        el.play().catch(finish);
      } else if (o.auto) {
        finish();
      } else {
        set({ loading: null });
        const text = res?.text || o.text;
        if (text) speak(text, o.lang, store.speed, ref, finish);
        else finish();
      }
    },
    [qc, premium],
  );

  return {
    play,
    stop: stopAudio,
    playing: s.playing,
    loading: s.loading,
    fallback: s.fallback,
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
