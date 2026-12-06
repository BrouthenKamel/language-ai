import type { ReactNode } from "react";
import { BridgeGlyph } from "./Icons";

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-[320px] flex-col items-center gap-2 px-4 py-12 text-center">
      <div className="mb-2 text-border-strong"><BridgeGlyph width={40} /></div>
      <h3 className="text-base font-semibold">{title}</h3>
      {body && <p className="text-sm text-muted">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  return (
    <EmptyState
      title="Something broke on our side."
      body={message ?? "Your progress is safe."}
      action={onRetry && <button onClick={onRetry} className="h-10 rounded-md border border-border-strong bg-surface px-4 text-[15px] font-semibold hover:bg-surface-2">Retry</button>}
    />
  );
}
