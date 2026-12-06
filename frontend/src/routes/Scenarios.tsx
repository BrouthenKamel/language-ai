import { Link, useNavigate, useParams } from "react-router";
import { useState } from "react";
import { useScenario, useScenarios } from "@/api/hooks";
import { Segmented } from "@/components/ui/Segmented";
import { WordsYoullMeet } from "@/features/scenario/WordsYoullMeet";
import { contextOrder, orderScenarios } from "@/lib/scenarioOrder";
import { AudioButton } from "@/components/ui/AudioButton";
import { Button } from "@/components/ui/Button";
import { InfoChip } from "@/components/ui/Chip";
import { ErrorState } from "@/components/ui/EmptyState";
import { LangDot } from "@/components/ui/LangDot";
import { Overline, Page, PageHead } from "@/components/ui/Page";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Skeleton } from "@/components/ui/Skeleton";
import { useFocus } from "@/hooks/useFocus";
import type { Target } from "@/api/types";

const CEFR: Record<string, string> = { A1: "beginner", A2: "elementary", B1: "intermediate", B2: "upper intermediate" };

const name: Record<string, string> = { spain: "Spain", barcelona: "Barcelona", italy: "Italy" };

function Briefing({ id }: { id: string }) {
  const { data: s, isError, refetch } = useScenario(id);
  const nav = useNavigate();
  const { focus } = useFocus();
  if (isError) return <Page><ErrorState onRetry={() => void refetch()} /></Page>;
  if (!s) return <Page><Skeleton className="mb-4 h-10 w-2/3" /><Skeleton className="h-40" /></Page>;
  const lang: Target = s.langs.includes(focus) ? focus : (s.langs[0] ?? "es");
  const go = () => nav(`/scenarios/${s.id}/play`);
  const toPhrases = () => document.getElementById("key-phrases")?.scrollIntoView({ behavior: "smooth" });
  return (
    <Page className="pb-32 lg:pb-0">
      <div className="mb-3 text-4xl">{s.emoji}</div>
      <PageHead overline={`Scenario · ${s.cefr}`} title={s.titleEn} sub={`${s.cefr} is ${CEFR[s.cefr] ?? "a level"} on the CEFR scale, the common European measure of language level.`} />
      <div className="-mt-2 mb-6 hidden gap-2 lg:flex">
        <Button size="lg" onClick={go}>Start</Button>
        <Button size="lg" variant="secondary" onClick={toPhrases}>Study key phrases</Button>
      </div>
      <p className="-mt-3 mb-6 text-[18px] leading-7 text-ink-2 lg:mt-0">{s.settingEn}</p>
      <h2 className="text-base font-semibold">Goal</h2>
      <p className="mb-6 text-ink-2">{s.goalEn}</p>
      <div className="mb-6 rounded-lg bg-saffron-tint p-4 text-sm text-ink-2"><div className="mb-1 text-xs font-semibold tracking-[0.06em] text-saffron-text uppercase">Culture note</div>{s.cultureNoteEn}</div>
      <div id="key-phrases"><Overline>Key phrases</Overline></div>
      <ul className="mb-8 divide-y divide-border rounded-lg border border-border bg-surface">
        {s.keyPhrases.map((k, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1"><div lang={lang} className="word text-lg">{k.text[lang]}</div><div className="text-sm text-muted">{k.en}</div></div>
            <AudioButton audioRef={`k:${s.id}:${i}:${lang}`} lang={lang} text={k.text[lang]} label="key phrase" size="compact" kind="sentence" />
          </li>
        ))}
      </ul>
      <WordsYoullMeet ids={s.conceptIds ?? []} lang={lang} />
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 flex gap-2 border-t border-border bg-surface/92 p-3 backdrop-blur-md lg:hidden">
        <Button size="lg" variant="secondary" onClick={toPhrases}>Study key phrases</Button>
        <Button size="lg" className="flex-1" onClick={go}>Start</Button>
      </div>
    </Page>
  );
}

export default function Scenarios() {
  const { id } = useParams();
  const { data, isError, refetch } = useScenarios();
  const { settings } = useFocus();
  const [ctxFilter, setCtxFilter] = useState("all");
  if (id) return <Briefing id={id} />;
  if (isError) return <Page><ErrorState onRetry={() => void refetch()} /></Page>;
  const groups: Record<string, typeof data extends undefined ? never : NonNullable<typeof data>["items"]> = {};
  if (data) orderScenarios(data.items, settings.phase).filter((s) => ctxFilter === "all" || s.context === ctxFilter).forEach((s) => (groups[s.context] ??= []).push(s));
    return (
    <Page>
      <PageHead title="Scenarios" sub="Practise short conversations with a real person on the other side. A wrong line gets a repair turn, not a fail screen. A1 is beginner level." />
      <Segmented
        label="Filter scenarios" className="mb-6" value={ctxFilter} onChange={setCtxFilter}
        options={[{ value: "all", label: "All" }, ...contextOrder(settings.phase).map((c) => ({ value: c, label: name[c] ?? c }))]}
      />
      {!data && <Skeleton className="h-24" />}
      {Object.entries(groups).map(([ctx, items]) => (
        <section key={ctx} className="mb-8">
          <Overline>{name[ctx] ?? ctx}</Overline>
          <div className="space-y-2">
            {items.map((s) => (
              <Link key={s.id} to={`/scenarios/${s.id}`} className="flex items-center gap-4 rounded-lg border border-border bg-surface p-4 hover:bg-surface-2/50">
                <span className="text-[28px]">{s.emoji}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">{s.titleEn}</h3>
                  <p className="truncate text-sm text-muted">{s.npcRoleEn}</p>
                  <div className="mt-1.5 flex items-center gap-2"><InfoChip tone="muted">{s.cefr}</InfoChip>{s.langs.map((l) => <LangDot key={l} lang={l} />)}</div>
                </div>
                {s.lastRun ? <div className="flex items-center gap-2"><ProgressRing pct={s.lastRun.score} size={16} label={`Score ${s.lastRun.score}`} /><span className="tnum text-sm">{s.lastRun.score}</span></div> : <InfoChip tone="accent">New</InfoChip>}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </Page>
  );
}
