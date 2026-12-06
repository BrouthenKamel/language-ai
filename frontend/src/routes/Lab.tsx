import { Link, useNavigate, useParams } from "react-router";
import { GitFork } from "lucide-react";
import { useDivergences, useFalseFriends, useLoans, useRule, useRules } from "@/api/hooks";
import type { Target } from "@/api/types";
import { InfoChip } from "@/components/ui/Chip";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { LangDot } from "@/components/ui/LangDot";
import { Page, PageHead, Overline } from "@/components/ui/Page";
import { Skeleton } from "@/components/ui/Skeleton";
import { Star8 } from "@/components/ui/Icons";
import { Button } from "@/components/ui/Button";
import { FalseFriendCallout } from "@/features/concept/FalseFriendCallout";
import { ConceptRows } from "@/features/concept/ConceptList";
import { useFocus } from "@/hooks/useFocus";
import { cn } from "@/lib/cn";

const TABS = [
  { to: "rules", label: "Sound rules" }, { to: "false-friends", label: "False friends" },
  { to: "loans", label: "Al-Andalus" }, { to: "divergences", label: "Divergences" },
];

function Tabs({ cur }: { cur: string }) {
  return (
    <div className="no-scrollbar -mx-5 mb-6 flex gap-1 overflow-x-auto border-b border-border px-5 lg:mx-0 lg:px-0">
      {TABS.map((t) => (
        <Link key={t.to} to={`/lab/${t.to}`} className={cn("-mb-px border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap", cur === t.to ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink")}>{t.label}</Link>
      ))}
    </div>
  );
}

function Rules() {
  const { data, isError, refetch } = useRules();
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-48" />;
  const cats = [...new Set(data.items.map((r) => r.category))];
  return (
    <>
      {cats.map((c) => (
        <section key={c} className="mb-6">
          <Overline>{c}</Overline>
          <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {data.items.filter((r) => r.category === c).map((r) => (
              <Link key={r.id} to={`/lab/rules/${r.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
                <div className="min-w-0 flex-1"><div className="font-mono text-[15px] font-medium text-sea-text">{r.fromLang} {r.title}</div><div className="text-sm text-muted">{r.reliability} reliability</div></div>
                <span className="tnum text-sm text-muted">explains {r.coverage} words</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

function RulePage({ id }: { id: string }) {
  const { data, isError, refetch } = useRule(id);
  const { focus, targets } = useFocus();
  const nav = useNavigate();
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-64" />;
  const ex = data.examples.filter((e) => !e.exception);
  const exc = data.examples.filter((e) => e.exception);
  return (
    <>
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase"><LangDot lang={data.fromLang} /> → <LangDot lang={data.toLang} /></div>
      <h1 className="mb-4 font-mono text-[28px] leading-9 font-medium">{data.title}</h1>
      <p className="mb-6 max-w-[680px] text-ink-2" dangerouslySetInnerHTML={{ __html: data.explanationMd.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>") }} />
      <table className="mb-6 w-full text-left">
        <tbody>{ex.map((e) => <tr key={e.source} className="border-b border-border"><td lang={data.fromLang} className="word py-2.5 text-lg">{e.source}</td><td className="text-faint">→</td><td lang={data.toLang} className="word text-lg">{e.target}</td><td className="text-right text-sm text-muted">{e.glossEn}</td></tr>)}</tbody>
      </table>
      {exc.length > 0 && <><Overline>Exceptions</Overline><ul className="mb-6 space-y-1">{exc.map((e) => <li key={e.source} className="flex items-center gap-3"><InfoChip tone="saffron">exception</InfoChip><span className="word">{e.source} → {e.target}</span></li>)}</ul></>}
      {data.concepts.length > 0 && <><Overline>Words this rule unlocks</Overline><ConceptRows items={data.concepts} focus={focus} targets={targets} /></>}
      <Button className="mt-6" onClick={() => nav("/drills/decoder")}>Decode 10 with this rule</Button>
    </>
  );
}

function FalseFriends() {
  const { data, isError, refetch } = useFalseFriends();
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-48" />;
  return <div className="grid gap-3 lg:grid-cols-2">{data.items.map((f) => <FalseFriendCallout key={f.id} ff={f} />)}</div>;
}

function Loans() {
  const { data, isError, refetch } = useLoans();
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-48" />;
  const T: Target[] = ["es", "ca", "it"];
  return (
    <>
      <div className="mb-6 rounded-lg bg-saffron-tint p-5">
        <div className="flex items-center gap-2 text-saffron-text"><Star8 /><span className="text-xs font-semibold tracking-[0.06em] uppercase">Al-Andalus layer</span></div>
        <h2 className="word mt-2 text-2xl">Your Arabic, hiding in plain Spanish.</h2>
        <p className="tnum mt-1 text-sm text-ink-2">{data.items.length} words you half-know through Arabic.</p>
      </div>
      <p className="mb-2 flex items-center gap-2 text-xs text-muted"><span className="size-2.5 rounded-full bg-lang-es" /> kept the Arabic <span className="ml-2 size-2.5 rounded-full border-[1.5px] border-lang-known" /> kept Latin · dots are ES, CA, IT</p>
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
        {data.items.map(({ concept: c, etymology: e }) => (
          <Link key={c.id} to={`/concept/${c.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-surface-2">
            <span lang={c.forms.es.lemma ? "es" : "en"} className="word text-[22px]">{c.forms.es.lemma}</span>
            <span className="flex gap-1.5">{T.map((t) => <span key={t} title={`${t}: ${e.langs.includes(t) ? "kept Arabic" : "kept Latin"}`} className={cn("size-2.5 rounded-full border-[1.5px]", e.langs.includes(t) ? `border-transparent bg-lang-${t}` : "border-lang-known")} />)}</span>
            <span lang="ar" dir="rtl" className="font-arabic ml-auto text-2xl">{e.formNative}</span>
          </Link>
        ))}
      </div>
    </>
  );
}

function Divergences() {
  const { data, isError, refetch } = useDivergences();
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-48" />;
  if (!data.items.length) return <EmptyState title="No divergences." />;
  return (
    <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
      {data.items.map(({ concept: c, note }) => (
        <Link key={c.id} to={`/concept/${c.id}`} className="block px-4 py-3 hover:bg-surface-2">
          <div className="flex items-baseline gap-4">{(["es", "ca", "it"] as const).map((t) => <span key={t} className="flex flex-1 items-center gap-2"><LangDot lang={t} code={false} size={6} /><span lang={t} className="word text-lg">{c.forms[t].lemma}</span></span>)}</div>
          {note && <p className="mt-1 flex items-start gap-1.5 text-sm text-sea-text"><GitFork size={14} className="mt-0.5 shrink-0" />{note}</p>}
        </Link>
      ))}
    </div>
  );
}

export default function Lab() {
  const { section = "rules", id } = useParams();
  const isRule = !!id;
  const cur = isRule ? "rules" : section;
  return (
    <Page>
      {isRule ? <Link to="/lab/rules" className="mb-3 inline-block text-sm text-muted hover:text-ink">‹ Sound rules</Link> : <PageHead overline="Transfer Lab" title="How the languages connect" />}
      {!isRule && <Tabs cur={cur} />}
      {isRule ? <RulePage id={id} /> : cur === "false-friends" ? <FalseFriends /> : cur === "loans" ? <Loans /> : cur === "divergences" ? <Divergences /> : <Rules />}
    </Page>
  );
}
