import { cn, formatCurrency, formatSigned } from "@/lib/utils";

/** Money in shows green with a plus; money out shows plain with a minus. */
export function Amount({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("tabular whitespace-nowrap", value > 0 ? "text-emerald-700" : "text-slate-900", className)}>
      {formatSigned(value)}
    </span>
  );
}

export function Money({ value, whole, className }: { value: number; whole?: boolean; className?: string }) {
  return <span className={cn("tabular whitespace-nowrap", className)}>{formatCurrency(value, { whole })}</span>;
}

export function CategoryDot({ color }: { color: string }) {
  return <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

export function ProgressBar({ value, color, className }: { value: number; color?: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, value * 100));
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-slate-100", className)}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color ?? "#059669" }} />
    </div>
  );
}
