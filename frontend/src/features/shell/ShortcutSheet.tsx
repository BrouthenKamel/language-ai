import { AnimatePresence, motion } from "motion/react";
import { Kbd } from "@/components/ui/Kbd";
import { useHotkeys } from "@/hooks/useHotkeys";
import { NAV } from "./nav";

const GROUPS: { title: string; rows: [string[], string][] }[] = [
  {
    title: "Anywhere",
    rows: [
      [["⌘", "K"], "Search & command palette"],
      [["?"], "This sheet"],
      [["Esc"], "Close / go back"],
    ],
  },
  { title: "Go to", rows: NAV.filter((n) => n.key).map((n) => [["g", n.key!], n.label] as [string[], string]) },
  {
    title: "Study",
    rows: [
      [["Space"], "Reveal / continue"],
      [["1", "2", "3", "4"], "Again / Hard / Good / Easy"],
      [["P"], "Play audio"],
      [["S"], "Slow audio 0.75×"],
    ],
  },
  {
    title: "Triage & concepts",
    rows: [
      [["→", "K"], "Obvious (known)"],
      [["←", "J"], "Surprised me (learn)"],
      [["U"], "Undo"],
      [["L"], "Learn this concept"],
      [["K"], "I know it (concept)"],
      [["⇧", "P"], "Switch phase (Spain / Italy)"],
    ],
  },
];

export function ShortcutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  useHotkeys({ Escape: onClose }, open);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-label="Keyboard shortcuts"
            className="max-h-[85dvh] w-full max-w-2xl overflow-auto rounded-t-3xl bg-surface p-6 shadow-e2 sm:rounded-3xl"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="mb-5 font-serif text-2xl">Keyboard</h2>
            <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
              {GROUPS.map((g) => (
                <section key={g.title}>
                  <h3 className="mb-2 text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">{g.title}</h3>
                  <ul className="space-y-1.5">
                    {g.rows.map(([keys, label]) => (
                      <li key={label} className="flex items-center justify-between gap-3 text-sm">
                        <span className="text-ink-2">{label}</span>
                        <span className="flex gap-1">
                          {keys.map((k, i) => (
                            <Kbd key={i}>{k}</Kbd>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
