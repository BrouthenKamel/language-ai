import { Link } from "react-router";
import { Ear, Search as SearchIcon, ShieldAlert, Shuffle } from "lucide-react";
import { Page, PageHead } from "@/components/ui/Page";
import { useContrast, useProgress } from "@/api/hooks";
import { useFocus } from "@/hooks/useFocus";

const D = [
  { to: "decoder", icon: SearchIcon, title: "Decoder", pitch: "Read words you've never seen.", meta: "10 items · ~3 min" },
  { to: "minefield", icon: ShieldAlert, title: "Minefield", pitch: "Spot the false friend before it spots you.", meta: "10 items · ~3 min" },
  { to: "spot", icon: Ear, title: "Spot the language", pitch: "ES, CA or IT? By ear.", meta: "10 items · ~3 min" },
  { to: "contrast", icon: Shuffle, title: "Contrast", pitch: "Your mix-ups, untangled.", meta: "Unlocks after your first sibling mix-up." },
];
export default function Drills() {
  const { data } = useProgress();
  const { focus } = useFocus();
  const contrast = useContrast(focus, 1);
  const hasInterference = contrast.data?.unlocked ?? (data?.interference.length ?? 0) > 0;
  return (
    <Page wide>
      <PageHead title="Drills" sub="Generated from the content. No streaks, just reps." />
      <div className="grid gap-3 lg:grid-cols-2">
        {D.map((d) => {
          const off = d.to === "contrast";
          const meta = off && hasInterference ? "10 items · ~3 min" : d.meta;
          const body = (
            <div className={`flex h-full gap-4 rounded-lg border border-border bg-surface p-4 ${off && !hasInterference ? "bg-surface-2" : "hover:bg-surface-2/50"}`}>
              <d.icon size={22} className="mt-0.5 text-sea" />
              <div><h2 className="font-semibold">{d.title}</h2><p className="text-sm text-ink-2">{d.pitch}</p><p className="mt-2 text-xs text-muted">{meta}</p></div>
            </div>
          );
          return off && !hasInterference ? <div key={d.to}>{body}</div> : <Link key={d.to} to={`/drills/${d.to}`}>{body}</Link>;
        })}
      </div>
    </Page>
  );
}
