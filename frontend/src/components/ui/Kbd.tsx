import { cn } from "@/lib/cn";
export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "keyhint hidden h-5 min-w-5 items-center justify-center rounded-[4px] border border-border-strong border-b-2 bg-surface px-[5px] font-mono text-[11px] font-medium text-muted lg:inline-flex",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
