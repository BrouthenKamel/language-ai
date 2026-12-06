import { Check, X } from "lucide-react";
import type { ConceptDetail, Etymology, Target } from "@/api/types";
import { TARGETS } from "@/api/types";
import { LangDot } from "@/components/ui/LangDot";
import { Star8 } from "@/components/ui/Icons";
import type { LoanMorph } from "@/lib/loan";
import { LoanCopy, LoanEquation, type LoanStage } from "./LoanConnector";

export function EtymologyCard({ e, concept, targets, loan }: { e: Etymology; concept: ConceptDetail; targets: Target[]; loan?: { morph: LoanMorph; stage: LoanStage; lemma: string } }) {
  if (e.confidence === "low") return null;
  const isAr = e.sourceLang === "ar";
  if (isAr) {
    const kept = (t: Target) => e.langs.includes(t);
    const hero = targets.find(kept) ?? targets[0] ?? "es";
    return (
      <section className="rounded-lg border-l-2 border-saffron bg-saffron-tint p-4">
        <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-[0.06em] text-saffron-text uppercase">
          <Star8 size={16} /> Al-Andalus · Arabic loan
        </h3>
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="word text-[26px] leading-8" lang={hero}>
              {concept.forms[hero].lemma}
            </div>
            <div className="mt-1 text-[13px] text-ink-2 italic">
              {loan ? (
                <>
                  <span className="loan-hl" data-on={loan.stage.on} data-anchor="ar-article">{loan.morph.articleTranslit}</span>{e.form.slice(loan.morph.articleTranslit.length)}
                </>
              ) : e.form}
            </div>
          </div>
          {!loan && <span className="text-xl text-saffron-text" aria-hidden>←</span>}
          <div lang="ar" dir="rtl" className="font-arabic text-[28px] leading-[44px]">{e.formNative}</div>
        </div>
        {loan && (
          <div className="mt-3 border-t border-saffron/30 pt-3">
            <LoanEquation morph={loan.morph} on={loan.stage.on} className="text-[15px] text-ink" />
            <LoanCopy morph={loan.morph} lemma={loan.lemma} show={loan.stage.copy} />
          </div>
        )}
        <ul className="mt-3 space-y-1 text-sm">
          {TARGETS.map((t) => (
            <li key={t} className="flex items-center gap-2">
              <LangDot lang={t} />
              {kept(t) ? (
                <span className="inline-flex items-center gap-1 font-medium text-olive-text"><Check size={14} /> kept the Arabic</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-muted"><X size={14} /> kept Latin ({concept.forms[t].lemma})</span>
              )}
            </li>
          ))}
        </ul>
        {e.note && <p className="mt-3 text-sm text-ink-2">{e.note}</p>}
      </section>
    );
  }
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <h3 className="mb-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase">Origin</h3>
      <p className="text-[15px]">
        <span className="uppercase text-muted">{e.sourceLang}</span> <span className="word italic">{e.form}</span>
        {e.gloss && <span className="text-muted"> “{e.gloss}”</span>}
        <span className="text-faint"> → </span>
        {e.langs.map((l, i) => (
          <span key={l} lang={l} className="word">{i > 0 && " · "}{concept.forms[l].lemma}</span>
        ))}
      </p>
      {e.note && <p className="mt-2 text-sm text-ink-2">{e.note}</p>}
    </section>
  );
}
