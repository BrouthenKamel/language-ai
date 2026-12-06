import { usePhaseSwitch } from "@/hooks/usePhaseSwitch";
import { useSettings } from "@/hooks/useSettings";
import { Segmented } from "@/components/ui/Segmented";

const STEPS: { n: number; title: string; body: string }[] = [
  { n: 1, title: "See what you already know", body: "Most Spanish, Catalan and Italian words look like French, English or Arabic. Pont shows you which ones." },
  { n: 2, title: "Learn only the surprises", body: "Check new words quickly. The ones you did not recognise become short review cards, a few minutes a day." },
  { n: 3, title: "Use it in real situations", body: "Play short conversations (a café, a flat viewing) and practise the patterns that connect the languages." },
];

/** First-run welcome: explains the method in three steps and lets the user pick the phase. */
export function Welcome() {
  const { settings } = useSettings();
  const setPhase = usePhaseSwitch();
  return (
    <section className="mb-3 rounded-xl border border-border bg-surface p-5 lg:p-6" aria-labelledby="welcome-h">
      <h2 id="welcome-h" className="word text-[22px] leading-7 font-[550]">Welcome to Pont</h2>
      <p className="mt-1 text-ink-2">You already know French, English and Arabic. Pont builds a bridge from them to your new languages.</p>
      <ol className="mt-4 space-y-3">
        {STEPS.map((s) => (
          <li key={s.n} className="flex gap-3">
            <span className="tnum grid size-6 shrink-0 place-items-center rounded-full bg-surface-3 text-xs font-semibold text-ink-2">{s.n}</span>
            <div><div className="font-medium">{s.title}</div><p className="text-sm text-muted">{s.body}</p></div>
          </li>
        ))}
      </ol>
      <div className="mt-5 border-t border-border pt-4">
        <div className="mb-2 text-sm font-medium">Where are you heading first?</div>
        <Segmented className="w-full" label="Phase" value={settings.phase} onChange={setPhase} options={[{ value: "spain", label: "Spain (Spanish, Catalan)" }, { value: "italy", label: "Italy (Italian)" }]} />
        <p className="mt-2 text-sm text-muted">You can change this any time in Settings.</p>
      </div>
    </section>
  );
}
