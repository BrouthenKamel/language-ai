export function StatTile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">{label}</div>
      <div className="tnum mt-1 font-serif text-[32px] leading-10" style={{ fontVariationSettings: '"opsz" 96' }}>{value}</div>
      {sub && <div className="text-sm text-muted">{sub}</div>}
    </div>
  );
}
