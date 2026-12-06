import { useState } from "react";
import { Link } from "react-router";
import { ChevronRight, Flag } from "lucide-react";
import { FlagSheet } from "@/components/FlagSheet";
import { Page, PageHead } from "@/components/ui/Page";
import { SECONDARY, SETTINGS_NAV } from "@/features/shell/nav";

const BLURB: Record<string, string> = {
  "/lab": "Why words look alike: sound rules, false friends, Arabic loans",
  "/parallel": "Six languages side by side: compare what you know with what you learn",
  "/drills": "Short 3-minute exercises to sharpen what you know",
  "/progress": "How much you can read, and what you mix up",
  "/settings": "Spain or Italy, daily limit, audio, display",
};
export default function More() {
  const items = [...SECONDARY, SETTINGS_NAV];
  const [flag, setFlag] = useState(false);
  return (
    <Page>
      <PageHead title="More" sub="Tools beyond the daily loop of Today, Study and Scenarios." />
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        {items.map((n) => (
          <Link key={n.to} to={n.to} className="flex min-h-[56px] items-center gap-3 border-b border-border px-4 py-3 last:border-b-0 hover:bg-surface-2">
            <n.icon size={20} strokeWidth={1.75} className="text-ink-2" />
            <div className="flex-1"><div className="font-medium">{n.label}</div><div className="text-sm text-muted">{BLURB[n.to]}</div></div>
            <ChevronRight size={16} className="text-faint" />
          </Link>
        ))}
        <button type="button" onClick={() => setFlag(true)} className="flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
          <Flag size={20} strokeWidth={1.75} className="text-ink-2" /><div className="flex-1 font-medium">Report an issue</div>
        </button>
      </div>
    <FlagSheet open={flag} onClose={() => setFlag(false)} targetType="general" targetId="app" placeholder="What went wrong, or what would help?" />
    </Page>
  );
}
