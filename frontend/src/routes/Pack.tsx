import { Link, useNavigate, useParams } from "react-router";
import { useCreateCards, usePack } from "@/api/hooks";
import { Button } from "@/components/ui/Button";
import { InfoChip } from "@/components/ui/Chip";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Page, PageHead } from "@/components/ui/Page";
import { Flag } from "@/components/ui/Flag";
import { Skeleton } from "@/components/ui/Skeleton";
import { AudioButton } from "@/components/ui/AudioButton";
import { ConceptRow } from "@/features/concept/ConceptRow";
import { useFocus } from "@/hooks/useFocus";
import { useToast } from "@/features/shell/Toasts";

export default function Pack() {
  const { id = "" } = useParams();
  const { data, isLoading, isError, error, refetch } = usePack(id);
  const { focus, targets } = useFocus();
  const create = useCreateCards();
  const nav = useNavigate();
  const toast = useToast();
  if (isError) {
    const nf = (error as { status?: number } | null)?.status === 404;
    return <Page>{nf ? <EmptyState title="This pack wandered off." body="Back to Explore." action={<Link to="/explore"><Button variant="secondary">Explore</Button></Link>} /> : <ErrorState onRetry={() => void refetch()} />}</Page>;
  }
  if (isLoading || !data) return <Page><Skeleton className="mb-6 h-12 w-2/3" />{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="mb-2 h-[52px]" />)}</Page>;
  const { pack, concepts } = data;
  const study = () =>
    create.mutate({ conceptIds: concepts.map((c) => c.id), lang: focus }, {
      onSuccess: (r) => { toast(`${r.created} cards added`, "success"); nav("/study"); },
      onError: () => toast("Couldn't add cards. Try again.", "error"),
    });
  return (
    <Page className="pb-24 lg:pb-0">
      <PageHead overline="Pack" title={<>{pack.context !== "all" && <Flag lang={pack.context} size={24} className="mr-2 align-[-1px]" />}{pack.emoji} {pack.titleEn}</>} sub={pack.descriptionEn} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <InfoChip tone="sea">{pack.context !== "all" && <Flag lang={pack.context} size={14} className="mr-1.5" />}{pack.context === "all" ? "Everywhere" : pack.context.toUpperCase()}</InfoChip>
        <span className="tnum text-sm text-muted">{pack.conceptCount} words</span>
        <div className="ml-auto hidden gap-2 lg:flex">
          <Button variant="secondary" onClick={() => nav("/triage")}>Word check first</Button>
          <Button loading={create.isPending} onClick={study}>Study this pack</Button>
        </div>
      </div>
      <div>
        {concepts.map((c) => (
          <div key={c.id} className="flex items-center gap-1">
            <div className="min-w-0 flex-1"><ConceptRow c={c} focus={focus} targets={targets} /></div>
            <AudioButton audioRef={`c:${c.id}:${focus}`} lang={focus} text={c.forms[focus].lemma} label={`${c.forms[focus].lemma}, ${focus}`} size="compact" />
          </div>
        ))}
      </div>
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 flex gap-2 border-t border-border bg-surface/92 p-3 backdrop-blur-md lg:hidden">
        <Button variant="secondary" size="lg" onClick={() => nav("/triage")}>Word check first</Button>
        <Button size="lg" className="flex-1" loading={create.isPending} onClick={study}>Study this pack</Button>
      </div>
    </Page>
  );
}
