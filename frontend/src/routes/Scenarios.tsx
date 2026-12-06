import { Link, useNavigate, useParams } from "react-router";
import { useScenario, useScenarios } from "@/api/hooks";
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

function Briefing({ id }: { id: string }) {
  const { data: s, isError, refetch } = useScenario(id);
  const nav = useNavigate();
  const { focus } = useFocus();
  if (isError) return <Page><ErrorState onRetry={() => void refetch()} /></Page>;
  if (!s) return <Page><Skeleton className="mb-4 h-10 w-2/3" /><Skeleton className="h-40" /></Page>;
  const lang: Target = s.langs.includes(focus) ? focus : (s.langs[0] ?? "es");
  return (
    <Page>
      <div className="mb-3 text-4xl">{s.emoji}</div>
      <PageHead overline={`Scenario · ${s.cefr}`} title={s.titleEn} />
      <p className="word -mt-3 mb-6 text-[18px] leading-7 text-ink-2 italic">{s.settingEn}</p>
      <h2 className="text-base font-semibold">Goal</h2>
      <p className="mb-6 text-ink-2">{s.goalEn}</p>
      <div className="mb-6 rounded-lg bg-saffron-tint p-4 text-sm text-ink-2"><div className="mb-1 text-xs font-semibold tracking-[0.06em] text-saffron-text uppercase">Culture note</div>{s.cultureNoteEn}</div>
      <Overline>Key phrases</Overline>
      <ul className="mb-8 divide-y divide-border rounded-lg border border-border bg-surface">
        {s.keyPhrases.map((k, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1"><div lang={lang} className="word text-lg">{k.text[lang]}</div><div className="text-sm text-muted">{k.en}</div></div>
            <AudioButton audioRef={`k:${s.id}:${i}:${lang}`} lang={lang} text={k.text[lang]} label="key phrase" size="compact" kind="sentence" />
          </li>
        ))}
      </ul>
      <Button size="lg" className="w-full" onClick={() => nav(`/scenarios/${s.id}/play`)}>Start</Button>
    </Page>
  );
}

export default function Scenarios() {
  const { id } = useParams();
  const { data, isError, refetch } = useScenarios();
  if (id) return <Briefing id={id} />;
  if (isError) return <Page><ErrorState onRetry={() => void refetch()} /></Page>;
  const groups: Record<string, typeof data extends undefined ? never : NonNullable<typeof data>["items"]> = {};
  data?.items.forEach((s) => (groups[s.context] ??= []).push(s));
  const name: Record<string, string> = { spain: "Spain", barcelona: "Barcelona", italy: "Italy" };
  return (
    <Page>
      <PageHead title="Scenarios" sub="Real situations with a real person on the other side. A wrong line gets a repair turn, not a fail screen." />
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
