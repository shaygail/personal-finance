import { cn, formatCurrency, formatSigned } from "@/lib/utils";

/** Money in shows in blue with a plus; money out in ink with a minus. */
export function Amount({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("tabular whitespace-nowrap", value > 0 ? "text-accent-ink" : "text-ink", className)}>
      {formatSigned(value)}
    </span>
  );
}

export function Money({ value, whole, className }: { value: number; whole?: boolean; className?: string }) {
  return <span className={cn("tabular whitespace-nowrap", className)}>{formatCurrency(value, { whole })}</span>;
}

export function CategoryDot({ color }: { color: string }) {
  return <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

/** A hairline track with a thin fill. */
export function ProgressBar({ value, color, className }: { value: number; color?: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, value * 100));
  return (
    <div className={cn("h-1 w-full bg-line/60", className)}>
      <div className="h-full" style={{ width: `${pct}%`, backgroundColor: color ?? "var(--accent)" }} />
    </div>
  );
}
