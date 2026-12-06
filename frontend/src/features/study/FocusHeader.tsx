import { X } from "lucide-react";

export function FocusHeader({ onClose, pct, right, title, fullBar }: { onClose: () => void; pct?: number; right?: React.ReactNode; title?: string; fullBar?: boolean }) {
  return (
    <header className="sticky top-0 z-10 bg-paper px-5 pt-[env(safe-area-inset-top)] lg:px-8">
      <div className="mx-auto flex h-14 max-w-[560px] items-center gap-3">
        <button onClick={onClose} aria-label="Close" className="-ml-2 grid size-10 place-items-center rounded-md text-ink-2 hover:bg-surface-2"><X size={20} /></button>
        {title && <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink-2">{title}</span>}
        {pct !== undefined && !fullBar && (
          <div className="h-[3px] flex-1 rounded-full bg-surface-3"><div className="h-full rounded-full bg-accent transition-[width] duration-[320ms]" style={{ width: `${pct}%` }} /></div>
        )}
        {right}
      </div>
      {pct !== undefined && fullBar && (
        <div className="mx-auto mb-3 h-[3px] max-w-[560px] rounded-full bg-surface-3"><div className="h-full rounded-full bg-accent transition-[width] duration-[320ms]" style={{ width: `${pct}%` }} /></div>
      )}
    </header>
  );
}
