import { useState } from "react";
import { TourSheet } from "@/features/onboarding/TourVideo";
import { ArrowDown, ArrowUp, Minus, Plus } from "lucide-react";
import { useMeta } from "@/api/hooks";
import type { Known, Target } from "@/api/types";
import { LangDot } from "@/components/ui/LangDot";
import { Flip } from "@/components/ui/Flip";
import { usePhaseSwitch } from "@/hooks/usePhaseSwitch";
import { Page, PageHead } from "@/components/ui/Page";
import { Segmented } from "@/components/ui/Segmented";
import { useSettings } from "@/hooks/useSettings";
import { useToast } from "@/features/shell/Toasts";
import { cn } from "@/lib/cn";

function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      {title && <h2 className="mb-2 px-1 text-xs font-semibold tracking-[0.06em] text-muted uppercase">{title}</h2>}
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">{children}</div>
    </section>
  );
}
function Row({ label, hint, children, stack }: { label: string; hint?: string; children: React.ReactNode; stack?: boolean }) {
  return (
    <div className={cn("flex min-h-[52px] gap-3 px-4 py-2.5", stack ? "flex-col" : "items-center justify-between")}>
      <div className="min-w-0"><div className="font-medium">{label}</div>{hint && <div className="text-sm text-muted">{hint}</div>}</div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn("relative h-[26px] w-[44px] rounded-full transition-colors duration-[200ms]", on ? "bg-olive" : "bg-surface-3")}>
      <span className={cn("absolute top-[3px] size-5 rounded-full bg-white shadow-e1 transition-all duration-[200ms]", on ? "left-[21px]" : "left-[3px]")} />
    </button>
  );
}

export default function Settings() {
  const { settings: s, update } = useSettings();
  const meta = useMeta();
  const toast = useToast();
  const tts = meta.data?.tts;
  const pct = tts ? Math.min(100, (tts.usedThisMonth / tts.monthlyBudget) * 100) : 0;
  const order: Target[] = s.phase === "spain" ? ["es", "ca", "it"] : ["it", "es", "ca"];
  const move = (k: Known, d: -1 | 1) => {
    const a = [...s.knownOrder];
    const i = a.indexOf(k);
    const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j]!, a[i]!];
    update({ knownOrder: a });
  };
  const toggleTarget = (t: Target) => {
    const on = s.visibleTargets.includes(t);
    if (on && s.visibleTargets.length === 1) return toast("Keep at least one language visible");
    update({ visibleTargets: on ? s.visibleTargets.filter((x) => x !== t) : [...s.visibleTargets, t] });
  };
  const setPhase = usePhaseSwitch();
  const [tour, setTour] = useState(false);
  return (
    <Page>
      <PageHead title="Settings" />
      <p className="mb-4 px-1 text-sm text-muted">Phase decides which language leads: Spain puts Spanish and Catalan first, Italy puts Italian first.</p>
      <Group title="Phase focus">
        <div className="p-4">
          <Segmented className="w-full" label="Phase" value={s.phase} onChange={setPhase} options={[{ value: "spain", label: "Spain" }, { value: "italy", label: "Italy" }]} />
          <p className="mt-3 flex items-center gap-3 text-sm text-muted">Order:
            {order.map((t, i) => <Flip as="span" key={t} dim={i === 2} className="font-semibold"><LangDot lang={t} code={false} className="mr-1" />{t.toUpperCase()}</Flip>)}
          </p>
        </div>
        <Row label="Focus language"><Segmented label="Focus language" value={s.focusLang} onChange={(v) => update({ focusLang: v })} options={order.map((t) => ({ value: t, label: t.toUpperCase() }))} /></Row>
        <Row label="Visible languages" stack>
          <div className="flex gap-3">{order.map((t) => <label key={t} className="flex items-center gap-1.5 text-sm font-semibold"><Toggle on={s.visibleTargets.includes(t)} onChange={() => toggleTarget(t)} label={`Show ${t}`} />{t.toUpperCase()}</label>)}</div>
        </Row>
        <Row label="Known languages" hint="Order of bridges" stack>
          <ul className="space-y-1">
            {s.knownOrder.map((k, i) => (
              <li key={k} className="flex items-center gap-3 rounded-md bg-surface-2 px-3 py-1.5">
                <LangDot lang={k} /><span className="flex-1 text-sm">{{ fr: "French", en: "English", ar: "Arabic" }[k]}</span>
                <button aria-label={`Move ${k} up`} disabled={i === 0} onClick={() => move(k, -1)} className="grid size-8 place-items-center rounded-md hover:bg-surface-3 disabled:opacity-30"><ArrowUp size={15} /></button>
                <button aria-label={`Move ${k} down`} disabled={i === s.knownOrder.length - 1} onClick={() => move(k, 1)} className="grid size-8 place-items-center rounded-md hover:bg-surface-3 disabled:opacity-30"><ArrowDown size={15} /></button>
              </li>
            ))}
          </ul>
        </Row>
      </Group>
      <Group title="Learning">
        <Row label="Register"><Segmented label="Register" value={s.registerDefault} onChange={(v) => update({ registerDefault: v })} options={[{ value: "formal", label: "Formal" }, { value: "informal", label: "Informal" }]} /></Row>
        <Row label="New cards per day" hint="New words added to review each day">
          <div className="flex items-center gap-3">
            <button aria-label="Fewer" onClick={() => update({ dailyNewLimit: Math.max(5, s.dailyNewLimit - 5) })} className="grid size-8 place-items-center rounded-md bg-surface-2"><Minus size={15} /></button>
            <span className="tnum w-8 text-center font-semibold">{s.dailyNewLimit}</span>
            <button aria-label="More" onClick={() => update({ dailyNewLimit: Math.min(50, s.dailyNewLimit + 5) })} className="grid size-8 place-items-center rounded-md bg-surface-2"><Plus size={15} /></button>
          </div>
        </Row>
        <Row label="Theme"><Segmented label="Theme" value={s.theme} onChange={(v) => update({ theme: v })} options={[{ value: "system", label: "System" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} /></Row>
      </Group>
      <Group title="Audio">
        <Row label="Autoplay" hint="Plays each new word or line in the native ElevenLabs voice. Clips are cached, so only the first play uses credits."><Toggle on={s.autoplayAudio} onChange={(v) => update({ autoplayAudio: v })} label="Autoplay" /></Row>
        <div className="px-4 py-3">
          <div className="mb-2 flex items-baseline justify-between"><span className="font-medium">Premium voice budget</span><span className="tnum text-sm text-muted">{tts ? `${tts.usedThisMonth.toLocaleString("en")} / ${tts.monthlyBudget.toLocaleString("en")} characters` : "…"}</span></div>
          <div className="h-1.5 rounded-full bg-surface-3" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Premium voice budget used">
            <div className="h-full rounded-full transition-all duration-[600ms]" style={{ width: `${pct}%`, background: pct >= 100 ? "var(--danger)" : pct >= 80 ? "var(--warn)" : "var(--sea)" }} />
          </div>
          <p className="mt-2 text-sm text-muted">This month, resets on the 1st. {tts?.provider === "none" && "ElevenLabs isn't configured on the server, so audio is unavailable."}</p>
        </div>
      </Group>
      <Group title="Display">
        <Row label="Show IPA"><Toggle on={s.showIpa} onChange={(v) => update({ showIpa: v })} label="Show IPA" /></Row>
        <Row label="Show Arabic vowels" hint="Preview"><div className="flex items-center gap-3"><span lang="ar" dir="rtl" className="font-arabic text-2xl">{s.showArabicVocalized ? "زَيْت" : "زيت"}</span><Toggle on={s.showArabicVocalized} onChange={(v) => update({ showArabicVocalized: v })} label="Show Arabic vowels" /></div></Row>
      </Group>
      <Group title="About">
        <Row label="Tour" hint="How Pont works, in about a minute"><button onClick={() => setTour(true)} className="rounded-md bg-surface-2 px-3 py-1.5 text-sm font-medium hover:bg-surface-3">Watch the 1-minute tour</button></Row>
        <Row label="Content">{meta.data ? <span className="tnum text-sm text-muted">{meta.data.counts.concepts} words · {meta.data.counts.scenarios} scenarios · {meta.data.counts.rules} rules</span> : null}</Row>
        <Row label="Version"><span className="font-mono text-sm text-muted">0.1.0</span></Row>
      </Group>
      <TourSheet open={tour} onClose={() => setTour(false)} />
    </Page>
  );
}
