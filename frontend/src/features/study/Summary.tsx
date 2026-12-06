import { Link, useNavigate } from "react-router";
import type { Target } from "@/api/types";
import { Button } from "@/components/ui/Button";
import { LangDot } from "@/components/ui/LangDot";
import { StatTile } from "@/components/ui/StatTile";
import { FocusHeader } from "./FocusHeader";
import { clearSession, type Result } from "./session";

const H = "mt-8 mb-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase";

function top<T extends string>(vals: (T | null)[], n: number): [T, number][] {
  const m = new Map<T, number>();
  for (const v of vals) if (v) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

export function Summary({ results, startedAt, focus, onMore }: { results: Result[]; startedAt: number; focus: Target; onMore: () => void }) {
  const nav = useNavigate();
  const leave = () => { clearSession(); nav("/"); };
  const mins = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
  const good = results.filter((r) => r.rating >= 2).length;
  const mix = results.filter((r) => r.interference);
  const hard = results.filter((r) => r.rating === 1 && !r.interference);
  const bridges = top(results.map((r) => r.rule ?? (r.via ? `via:${r.via}` : null)), 3);
  const first = mix[0]?.interference;
  return (
    <div className="min-h-dvh">
      <FocusHeader onClose={leave} />
      <div className="mx-auto max-w-[560px] px-5 pt-4 pb-10">
        <h1 className="word text-[34px] leading-10 font-[550]" style={{ fontVariationSettings: '"opsz" 48' }}>Hecho.</h1>
        <p className="mt-1 text-muted">{results.length} {results.length === 1 ? "card" : "cards"} in {mins} min, this sitting</p>
        {first && (
          <p className="mt-2 text-ink-2">
            You mixed up <em lang={first.focus} className="word">{first.expected}</em> ({first.focus.toUpperCase()}) and <em lang={first.lang} className="word">{first.given}</em> ({first.lang.toUpperCase()}){mix.length > 1 ? `, ${mix.length} times` : ""}. We&apos;ve made a card for that.
          </p>
        )}
        <div className="mt-6 grid grid-cols-3 gap-3">
          <StatTile label="Retention" value={`${Math.round((100 * good) / Math.max(1, results.length))}%`} />
          <StatTile label="New" value={results.filter((r) => r.isNew).length} />
          <StatTile label="Mix-ups" value={mix.length} />
        </div>
        {bridges.length > 0 && (
          <>
            <h2 className={H}>Bridges you used</h2>
            <div className="flex flex-wrap gap-2">
              {bridges.map(([k, n]) => {
                const lang = k.startsWith("via:") ? k.slice(4) : null;
                return (
                  <span key={k} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-sea-tint px-3 text-[13px] font-medium text-sea-text">
                    {lang === "fr" || lang === "en" || lang === "ar" ? <LangDot lang={lang} /> : <span className="font-mono whitespace-nowrap">{k}</span>}
                    <span className="tnum text-muted">×{n}</span>
                  </span>
                );
              })}
            </div>
          </>
        )}
        {mix.length > 0 && (
          <>
            <h2 className={H}>Mix-ups</h2>
            <ul className="space-y-1.5">
              {mix.map((m) => (
                <li key={m.cardId} className="flex items-center gap-2 text-[17px]">
                  <LangDot lang={focus} /><span lang={focus} className="word">{m.interference?.expected}</span>
                  <span className="text-faint">⇄</span>
                  {m.interference && <><LangDot lang={m.interference.lang} /><span lang={m.interference.lang} className="word">{m.interference.given}</span></>}
                </li>
              ))}
            </ul>
          </>
        )}
        {hard.length > 0 && (
          <>
            <h2 className={H}>Struggled</h2>
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
              {hard.map((h) => (
                <li key={h.cardId}><Link to={`/concept/${h.conceptId}`} className="word flex px-4 py-3 text-lg" lang={focus}>{h.word}</Link></li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-8 flex gap-2">
          <Button size="lg" variant="secondary" className="flex-1" onClick={leave}>Done</Button>
          <Button size="lg" className="flex-1" onClick={onMore}>10 more</Button>
        </div>
      </div>
    </div>
  );
}
