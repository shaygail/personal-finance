/** Settle mark: three lines settling, longest on top. */
export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" fill="#1a1d21" />
      <rect x="14" y="20" width="36" height="5" fill="#5b9bdb" />
      <rect x="14" y="30" width="26" height="5" fill="#5b9bdb" opacity=".75" />
      <rect x="14" y="40" width="16" height="5" fill="#5b9bdb" opacity=".5" />
    </svg>
  );
}
