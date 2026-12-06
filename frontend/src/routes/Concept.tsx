import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ChevronLeft, ChevronRight, Ellipsis, GitFork } from "lucide-react";
import { useConcept, useFlag, useSettingsQuery, useTriage } from "@/api/hooks";
import type { ConceptDetail, Target } from "@/api/types";
import { AudioButton } from "@/components/ui/AudioButton";
import { Button } from "@/components/ui/Button";
import { DiffWord } from "@/components/ui/DiffWord";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Kbd } from "@/components/ui/Kbd";
import { LangDot } from "@/components/ui/LangDot";
import { Overline, Page } from "@/components/ui/Page";
import { Sheet } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { TransferBadge } from "@/components/ui/TransferBadge";
import { Word } from "@/components/ui/Word";
import { BridgePanel } from "@/features/concept/BridgePanel";
import { EtymologyCard } from "@/features/concept/EtymologyCard";
import { ExampleCard } from "@/features/concept/ExampleCard";
import { FalseFriendCallout } from "@/features/concept/FalseFriendCallout";
import { useToast } from "@/features/shell/Toasts";
import { useAudio } from "@/hooks/useAudio";
import { useFocus } from "@/hooks/useFocus";
import { useHotkeys } from "@/hooks/useHotkeys";
import { cn } from "@/lib/cn";

const POS_GENDER = (c: ConceptDetail, l: Target) => c.forms[l].gender;

function Strip({ c, focus, targets }: { c: ConceptDetail; focus: Target; targets: Target[] }) {
  const sibs = targets.filter((t) => t !== focus);
  return (
    <>
      {/* mobile: sibling rows */}
      <div className="rounded-lg border border-border bg-surface lg:hidden">
        {sibs.map((t) => {
          const f = c.forms[t];
          return (
            <div key={t} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
              <LangDot lang={t} className="w-9" />
              <DiffWord lang={t} lemma={f.lemma} article={f.article} reference={c.forms[focus].lemma} className="text-[26px] leading-8" />
              <span className="ml-auto flex items-center gap-2">
                {f.ipa && <span className="font-mono text-[13px] whitespace-nowrap text-muted">/{f.ipa}/</span>}
                <AudioButton audioRef={`c:${c.id}:${t}`} lang={t} text={f.lemma} label={`${f.lemma}, ${t}`} size="compact" />
              </span>
            </div>
          );
        })}
      </div>
      {/* desktop: tri-column */}
      <div className={cn("hidden overflow-hidden rounded-lg border border-border bg-surface lg:grid")} style={{ gridTemplateColumns: `repeat(${targets.length}, 1fr)` }}>
        {targets.map((t, i) => {
          const f = c.forms[t];
          return (
            <div key={t} className={cn("border-l border-border p-4 first:border-l-0", t === focus ? "border-t-2" : "border-t-2 border-t-transparent", i === 2 && targets.length === 3 && "opacity-70 transition hover:opacity-100")} style={t === focus ? { borderTopColor: `var(--lang-${t})` } : undefined}>
              <div className="mb-2 flex items-center justify-between"><LangDot lang={t} /><AudioButton audioRef={`c:${c.id}:${t}`} lang={t} text={f.lemma} label={`${f.lemma}, ${t}`} size="compact" /></div>
              <DiffWord lang={t} lemma={f.lemma} article={f.article} reference={c.forms[focus].lemma} isReference={t === focus} className="text-[30px] leading-9" />
              {f.ipa && <div className="mt-1 font-mono text-[13px] text-muted">/{f.ipa}/</div>}
              <div className="mt-3"><TransferBadge transfer={c.transfer[t]} score /></div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function FlagSheet({ open, onClose, id }: { open: boolean; onClose: () => void; id: string }) {
  const [msg, setMsg] = useState("");
  const flag = useFlag();
  const toast = useToast();
  return (
    <Sheet open={open} onClose={onClose} title="Report an issue">
      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={4} placeholder="What's wrong with this word?" className="w-full rounded-md border border-border-strong bg-surface-2 p-3 text-base outline-none focus:border-sea" />
      <Button className="mt-3 w-full" loading={flag.isPending} disabled={!msg.trim()} onClick={() => flag.mutate({ targetType: "concept", targetId: id, message: msg }, { onSuccess: () => { toast("Thanks. Flag sent.", "success"); setMsg(""); onClose(); }, onError: () => toast("Couldn't send. Try again.", "error") })}>Send</Button>
    </Sheet>
  );
}

export default function Concept() {
  const { id } = useParams();
  const { data: c, isLoading, isError, error, refetch } = useConcept(id);
  const { focus, targets, settings } = useFocus();
  const nav = useNavigate();
  const toast = useToast();
  const triage = useTriage();
  const audio = useAudio();
  const [flag, setFlag] = useState(false);
  const [menu, setMenu] = useState(false);
  const [openAll, setOpenAll] = useState(false);
  const sq = useSettingsQuery();

  useHotkeys({
    " ": () => c && void audio.play(`c:${c.id}:${focus}`, { lang: focus, text: c.forms[focus].lemma }),
    ...Object.fromEntries(targets.map((t, i) => [String(i + 1), () => c && void audio.play(`c:${c.id}:${t}`, { lang: t, text: c.forms[t].lemma })])),
    ArrowLeft: () => c?.siblings.prev && nav(`/concept/${c.siblings.prev}`),
    ArrowRight: () => c?.siblings.next && nav(`/concept/${c.siblings.next}`),
    e: () => setOpenAll((o) => !o),
    l: () => c && decide("learn"),
    k: () => c && decide("known"),
    f: () => setFlag(true),
    Escape: () => nav(-1),
  });

  function decide(v: "learn" | "known") {
    if (!c) return;
    triage.mutate({ conceptId: c.id, lang: focus, verdict: v === "known" ? "known" : "learn" }, {
      onSuccess: () => { toast(v === "learn" ? "Added to your study queue" : "Marked as known", "success"); void refetch(); },
      onError: () => toast("Couldn't save. Try again.", "error"),
    });
  }

  if (isError) {
    const nf = (error as { status?: number }).status === 404;
    return <Page>{nf ? <EmptyState title="This word wandered off." body="Back to Explore." action={<Link to="/explore"><Button variant="secondary">Explore</Button></Link>} /> : <ErrorState onRetry={() => void refetch()} />}</Page>;
  }
  if (isLoading || !c) {
    return (
      <Page wide><div className="lg:grid lg:grid-cols-[7fr_5fr] lg:gap-6"><div className="space-y-4"><Skeleton className="h-4 w-40" /><Skeleton className="h-14 w-3/5" /><Skeleton className="h-4 w-32" /><Skeleton className="h-36 w-full" /><Skeleton className="h-28 w-full" /></div><div className="mt-6 space-y-4 lg:mt-0"><Skeleton className="h-40 w-full" /></div></div></Page>
    );
  }

  const f = c.forms[focus];
  const g = POS_GENDER(c, focus);
  const status = c.study[focus];
  const triagedAs = c.triaged[focus];
  const div = c.links.find((l) => l.type === "divergent" && l.note);
  const vocal = sq.data?.showArabicVocalized ?? settings.showArabicVocalized;
  const examples = [...c.examples].sort((a, b) => (a.register === settings.registerDefault ? -1 : 0) - (b.register === settings.registerDefault ? -1 : 0));
  const actions = status || triagedAs ? (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-muted">{triagedAs === "known" && !status ? "Marked known" : status ? `In ${status.state === "new" ? "your queue" : "review"}` : ""}</span>
      <Link to="/study"><Button size="md">Study now</Button></Link>
    </div>
  ) : (
    <div className="flex gap-2">
      <Button size="lg" className="flex-1 lg:h-10" loading={triage.isPending} onClick={() => decide("learn")}>Learn this <Kbd className="ml-1 border-current/30 bg-transparent text-accent-on">L</Kbd></Button>
      <Button size="lg" variant="secondary" className="flex-1 lg:h-10" onClick={() => decide("known")}>I know it <Kbd className="ml-1">K</Kbd></Button>
    </div>
  );

  return (
    <Page wide className="pb-28 lg:pb-0">
      <div className="mb-3 flex items-center gap-2 text-sm text-muted">
        <Link to={`/theme/${c.theme}`} className="hover:text-ink">{c.theme}</Link><span>›</span><span className="capitalize">{c.subtheme}</span>
        <button onClick={() => setMenu(true)} aria-label="More" className="ml-auto grid size-10 place-items-center rounded-md hover:bg-surface-2"><Ellipsis size={20} /></button>
      </div>
      <div className="lg:grid lg:grid-cols-[7fr_5fr] lg:gap-6">
        <div className="min-w-0 space-y-6">
          <header>
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase">
              <span className="text-xl normal-case" aria-hidden>{c.emoji}</span>
              <span>{c.pos} · {c.cefr}{g ? ` · ${g}` : ""}</span>
              <TransferBadge transfer={c.transfer[focus]} score className="ml-auto" />
            </div>
            <div className="flex items-center gap-4">
              <h1 className="word text-[48px] leading-[52px] font-medium tracking-[-0.02em] lg:text-[64px] lg:leading-[68px]" style={{ fontVariationSettings: '"opsz" 96, "SOFT" 30' }}>
                <Word lang={focus} lemma={f.lemma} article={f.article} />
              </h1>
              <AudioButton audioRef={`c:${c.id}:${focus}`} lang={focus} text={f.lemma} label={`${f.lemma}, ${focus}`} size="lg" />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 text-muted">
              {settings.showIpa && f.ipa && <span className="font-mono text-[13px]">/{f.ipa}/</span>}
              {f.plural && <span className="text-sm">pl. <span lang={focus} className="word">{f.plural}</span></span>}
              <span lang="en" className="text-sm">— {c.glossEn}</span>
            </div>
          </header>
          {c.falseFriends.map((ff) => <FalseFriendCallout key={ff.id} ff={ff} />)}
          <section>
            <Strip c={c} focus={focus} targets={targets} />
            {div && (
              <p className="mt-2 flex items-start gap-2 text-sm text-sea-text"><GitFork size={15} className="mt-0.5 shrink-0" />{div.note}</p>
            )}
          </section>
          <div className="lg:hidden space-y-6">
            <BridgePanel c={c} focus={focus} targets={targets} vocalized={vocal} />
            {c.etymology.map((e) => <EtymologyCard key={e.form} e={e} concept={c} targets={targets} />)}
          </div>
          <section>
            <Overline>In use</Overline>
            <div className="space-y-3">
              {examples.slice(0, 3).map((ex, i) => <ExampleCard key={ex.id} ex={ex} focus={focus} targets={targets} known={settings.knownOrder} defaultOpen={openAll && i === 0} />)}
            </div>
          </section>
          {c.note && (
            <section className="lg:hidden"><Overline>Note</Overline><p className="max-w-[680px] text-ink-2">{c.note}</p></section>
          )}
          <nav className="flex items-center justify-between border-t border-border pt-4 text-sm">
            {c.siblings.prev ? <Link to={`/concept/${c.siblings.prev}`} className="inline-flex items-center gap-1 text-ink-2 hover:text-ink"><ChevronLeft size={16} />prev <Kbd>←</Kbd></Link> : <span />}
            {c.siblings.next ? <Link to={`/concept/${c.siblings.next}`} className="inline-flex items-center gap-1 text-ink-2 hover:text-ink">next <Kbd>→</Kbd><ChevronRight size={16} /></Link> : <span />}
          </nav>
        </div>
        <aside className="mt-6 hidden space-y-6 lg:mt-0 lg:block">
          <BridgePanel c={c} focus={focus} targets={targets} vocalized={vocal} />
          {c.etymology.map((e) => <EtymologyCard key={e.form} e={e} concept={c} targets={targets} />)}
          {c.ruleMatches.length > 0 && (
            <section>
              <Overline>Rules that explain this</Overline>
              <div className="flex flex-wrap gap-2">
                {c.ruleMatches.map((r) => <Link key={r.ruleId} to={`/lab/rules/${r.ruleId}`} className="inline-flex h-7 items-center rounded-[6px] bg-sea-tint px-2.5 font-mono text-xs text-sea-text hover:underline">{r.title}</Link>)}
              </div>
            </section>
          )}
          {c.note && <section><Overline>Note</Overline><p className="text-ink-2">{c.note}</p></section>}
          <div className="sticky top-20">{actions}<button onClick={() => setFlag(true)} className="mt-3 text-sm text-muted hover:text-ink">Report issue <Kbd>F</Kbd></button></div>
        </aside>
      </div>
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 border-t border-border bg-surface/92 p-3 backdrop-blur-md lg:hidden">{actions}</div>
      <Sheet open={menu} onClose={() => setMenu(false)} title="Options">
        <div className="divide-y divide-border">
          <button className="w-full py-3 text-left" onClick={() => { setMenu(false); setFlag(true); }}>Report issue</button>
          <button className="w-full py-3 text-left" onClick={() => { void navigator.clipboard?.writeText(window.location.href); toast("Link copied", "success"); setMenu(false); }}>Copy link</button>
        </div>
      </Sheet>
      <FlagSheet open={flag} onClose={() => setFlag(false)} id={c.id} />
    </Page>
  );
}
