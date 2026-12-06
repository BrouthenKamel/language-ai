import { Link, useNavigate } from "react-router";
import { useSrsStats, useStartFirst72, useTriageNext } from "@/api/hooks";
import type { Target } from "@/api/types";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/features/shell/Toasts";

/** Study empty state: onboarding for brand-new users, triage for the rest. Never a bare "Nothing due". */
export function EmptyQueue({ focus, onStarted }: { focus: Target; onStarted: () => void }) {
  const nav = useNavigate();
  const toast = useToast();
  const stats = useSrsStats();
  const triage = useTriageNext(focus, 1);
  const start = useStartFirst72();
  const brandNew = (stats.data?.byLang[focus].total ?? 1) === 0;
  const remaining = triage.data?.remaining ?? 0;
  const begin = () =>
    start.mutate(focus, {
      onSuccess: (r) => {
        toast(`${r.created} cards added`, "success");
        onStarted();
      },
      onError: () => toast("Couldn't add the words. Try again.", "error"),
    });
  if (brandNew)
    return (
      <EmptyState
        title="Your queue is empty, because you haven't started yet."
        body="Start with First 72 hours: 10 words for landing, SIM and keys."
        action={
          <div className="flex flex-col gap-2">
            <Button size="lg" loading={start.isPending} onClick={begin}>Add 10 words</Button>
            <Link to="/triage"><Button size="lg" variant="secondary" className="w-full">Check new words</Button></Link>
          </div>
        }
      />
    );
  return (
    <EmptyState
      title={remaining > 0 ? "Queue clear." : "Nothing due. Go outside and use it."}
      body={remaining > 0 ? `${remaining.toLocaleString()} words are still waiting for a quick check.` : undefined}
      action={remaining > 0 ? <Button size="lg" onClick={() => nav("/triage")}>Check 30 new words</Button> : <Button variant="secondary" onClick={() => nav("/scenarios")}>Try a scenario</Button>}
    />
  );
}
