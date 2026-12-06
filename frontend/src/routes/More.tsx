import { Link } from "react-router";
import { ChevronRight, Flag } from "lucide-react";
import { Page, PageHead } from "@/components/ui/Page";
import { SECONDARY, SETTINGS_NAV } from "@/features/shell/nav";

const BLURB: Record<string, string> = {
  "/lab": "Sound rules, false friends, Arabic loans, divergences",
  "/drills": "Decoder, minefield, spot the language",
  "/progress": "What you can read, what you mix up",
  "/settings": "Phase, audio, display",
};
export default function More() {
  const items = [...SECONDARY, SETTINGS_NAV];
  return (
    <Page>
      <PageHead title="More" />
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        {items.map((n) => (
          <Link key={n.to} to={n.to} className="flex min-h-[56px] items-center gap-3 border-b border-border px-4 py-3 last:border-b-0 hover:bg-surface-2">
            <n.icon size={20} strokeWidth={1.75} className="text-ink-2" />
            <div className="flex-1"><div className="font-medium">{n.label}</div><div className="text-sm text-muted">{BLURB[n.to]}</div></div>
            <ChevronRight size={16} className="text-faint" />
          </Link>
        ))}
        <a href="mailto:?subject=Pont%20issue" className="flex min-h-[56px] items-center gap-3 px-4 py-3 hover:bg-surface-2">
          <Flag size={20} strokeWidth={1.75} className="text-ink-2" /><div className="flex-1 font-medium">Report an issue</div>
        </a>
      </div>
    </Page>
  );
}
