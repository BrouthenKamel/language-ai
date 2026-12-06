import { useQueries } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { api } from "@/api/client";
import { qk, useCreateCards } from "@/api/hooks";
import type { ConceptDetail, Target } from "@/api/types";
import { Button } from "@/components/ui/Button";
import { Overline } from "@/components/ui/Page";
import { ConceptRow } from "@/features/concept/ConceptRow";
import { useToast } from "@/features/shell/Toasts";
import { useFocus } from "@/hooks/useFocus";

/** "Words you'll meet" block of the scenario briefing, with an Add-to-study action. */
export function WordsYoullMeet({ ids, lang }: { ids: string[]; lang: Target }) {
  const { targets } = useFocus();
  const nav = useNavigate();
  const toast = useToast();
  const cards = useCreateCards();
  const shown = ids.slice(0, 8);
  const rows = useQueries({
    queries: shown.map((id) => ({ queryKey: qk.concept(id), queryFn: () => api.get<ConceptDetail>(`/concepts/${id}`), staleTime: 5 * 60_000 })),
  });
  if (!ids.length) return null;
  const add = () =>
    cards.mutate({ conceptIds: ids, lang }, {
      onSuccess: (r) => { toast(`${r.created} cards added`, "success"); nav("/study"); },
      onError: () => toast("Couldn't add cards. Try again.", "error"),
    });
  return (
    <section className="mb-8">
      <div className="mb-2 flex items-center justify-between gap-3">
        <Overline className="mb-0">Words you&apos;ll meet</Overline>
        <Button size="sm" variant="secondary" loading={cards.isPending} onClick={add}>Add {ids.length} to study</Button>
      </div>
      <div>
        {rows.map((r, i) => (r.data ? <ConceptRow key={shown[i]} c={r.data} focus={lang} targets={targets} /> : <div key={shown[i]} className="h-[52px]" />))}
      </div>
      {ids.length > shown.length && <p className="mt-2 text-sm text-muted">and {ids.length - shown.length} more</p>}
    </section>
  );
}
