import type { Lang, LinkType } from "@/api/types";

/** Fixed column order: what you know, then what you are learning. */
export const DISPLAY_ORDER: Lang[] = ["en", "fr", "ar", "es", "ca", "it"];
export const KNOWN_LANGS: Lang[] = ["en", "fr", "ar"];
export const TARGET_LANGS: Lang[] = ["es", "ca", "it"];
export const ROMANCE: Lang[] = ["fr", "es", "ca", "it"];

export const LANG_NAME: Record<Lang, string> = {
  en: "English", fr: "French", ar: "Arabic", es: "Spanish", ca: "Catalan", it: "Italian",
};

export const PRESETS: { id: string; label: string; langs: Lang[] }[] = [
  { id: "all", label: "All 6", langs: DISPLAY_ORDER },
  { id: "romance", label: "Romance only (FR·ES·CA·IT)", langs: ROMANCE },
  { id: "targets", label: "Targets only", langs: TARGET_LANGS },
  { id: "arabic", label: "Arabic bridge (AR + targets)", langs: ["ar", ...TARGET_LANGS] },
];

export const sortLangs = (l: Lang[]): Lang[] => DISPLAY_ORDER.filter((x) => l.includes(x));
export const isTargetLang = (l: Lang) => TARGET_LANGS.includes(l);
export const isRomance = (l: Lang) => ROMANCE.includes(l);

export const presetFor = (langs: Lang[]): string | null => {
  const s = sortLangs(langs).join();
  return PRESETS.find((p) => sortLangs(p.langs).join() === s)?.id ?? null;
};

/** Toggle a language; never allows fewer than two languages (a comparison needs two). */
export function toggleLang(langs: Lang[], l: Lang): Lang[] {
  if (langs.includes(l)) return langs.length <= 2 ? langs : langs.filter((x) => x !== l);
  return sortLangs([...langs, l]);
}

/** The Romance language every other Romance form is diffed against. Null when no Romance language is selected. */
export function resolveAnchor(langs: Lang[], anchor: Lang | null): Lang | null {
  if (anchor && langs.includes(anchor) && isRomance(anchor)) return anchor;
  return langs.find((l) => l === "fr") ?? langs.find(isRomance) ?? null;
}

export const LINK_LABEL: Record<LinkType, string> = {
  cognate: "cognate",
  partial_cognate: "partial cognate",
  loan: "loan",
  false_friend: "false friend",
  calque: "calque",
  divergent: "diverges",
};

type PairLink = { a: Lang; b: Lang; type: LinkType; note?: string | null };

export function linkBetween<T extends PairLink>(links: T[], x: Lang, y: Lang): T | undefined {
  return links.find((l) => (l.a === x && l.b === y) || (l.a === y && l.b === x));
}

/** Links between selected languages that do not involve the anchor (those show on the anchor's cells). */
export function otherPairs<T extends PairLink>(links: T[], langs: Lang[], anchor: Lang | null): T[] {
  return links.filter((l) => langs.includes(l.a) && langs.includes(l.b) && l.a !== anchor && l.b !== anchor);
}

/** Mobile column/stack order: learning languages first (in the given phase order), then known languages. */
export function targetsFirst(langs: Lang[], targets: Lang[]): Lang[] {
  const t = targets.filter((x) => langs.includes(x));
  const rest = sortLangs(langs).filter((x) => !t.includes(x));
  const extraTargets = rest.filter(isTargetLang);
  return [...t, ...extraTargets, ...rest.filter((x) => !isTargetLang(x))];
}
