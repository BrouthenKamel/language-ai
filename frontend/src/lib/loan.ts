import type { Etymology } from "@/api/types";

export interface LoanMorph {
  /** Transliterated article as written in the source, e.g. "az-". */
  articleTranslit: string;
  /** Source word without the article, e.g. "zayt". */
  stem: string;
  /** Leading letters of the target lemma that come from the article ("a" or "al"). */
  prefix: string;
  /** The rest of the target lemma. */
  rest: string;
}

const ARTICLE = /^(al|a[tdrzsšṣḍṭẓln])-/i;

/** Signature B: split an Arabic loan into article + stem, matched against the target lemma. Null when there's no clean prefix match. */
export function loanMorph(e: Etymology | undefined, lemma: string): LoanMorph | null {
  if (!e || e.sourceLang !== "ar" || !/^ال/.test(e.formNative ?? "")) return null;
  const m = ARTICLE.exec(e.form);
  if (!m) return null;
  const l = lemma.toLowerCase();
  const prefix = l.startsWith("al") ? "al" : l.startsWith("a") ? "a" : "";
  if (!prefix) return null;
  return { articleTranslit: m[0], stem: e.form.slice(m[0].length), prefix: lemma.slice(0, prefix.length), rest: lemma.slice(prefix.length) };
}

export const arabicLoan = (etymology: Etymology[], lang: string): Etymology | undefined =>
  etymology.find((e) => e.sourceLang === "ar" && e.confidence !== "low" && e.langs.includes(lang as never));
