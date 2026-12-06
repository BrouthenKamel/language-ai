export function Arch({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size / 2} viewBox="0 0 12 6" fill="none" className={className} aria-hidden>
      <path d="M1 6C1 2.7 3.2 1 6 1s5 1.7 5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
export function Star8({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden fill="currentColor">
      <path d="M8 0l1.6 3.3L13.2 2.8l-.5 3.6L16 8l-3.3 1.6.5 3.6-3.6-.5L8 16l-1.6-3.3-3.6.5.5-3.6L0 8l3.3-1.6-.5-3.6 3.6.5z" />
    </svg>
  );
}
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`relative inline-block font-serif text-[26px] leading-none font-semibold tracking-[-0.02em] ${className ?? ""}`} style={{ fontVariationSettings: '"opsz" 72, "SOFT" 50' }}>
      pont
      <svg className="absolute -top-[3px] left-[8px] text-accent" width="26" height="9" viewBox="0 0 26 9" fill="none" aria-hidden>
        <path d="M1 8C1 3.5 6 1 13 1s12 2.5 12 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/** Static bridge glyph (arch, two piers, deck line) used in empty states. */
export function BridgeGlyph({ width = 40, className }: { width?: number; className?: string }) {
  return (
    <svg width={width} height={(width * 24) / 40} viewBox="0 0 40 24" fill="none" className={className} aria-hidden>
      <path d="M6 18C6 8 12.5 3 20 3s14 5 14 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M6 18v4M34 18v4M2 18h36" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
