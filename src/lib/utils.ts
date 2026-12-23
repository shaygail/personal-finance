import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const nzd = new Intl.NumberFormat("en-NZ", { style: "currency", currency: "NZD" });
const nzdWhole = new Intl.NumberFormat("en-NZ", {
  style: "currency",
  currency: "NZD",
  maximumFractionDigits: 0,
});

export function formatCurrency(amount: number, opts: { whole?: boolean } = {}): string {
  // Avoid "-$0.00" after rounding
  const value = Math.abs(amount) < 0.005 ? 0 : amount;
  return (opts.whole ? nzdWhole : nzd).format(value);
}

/** "+$12.00" / "-$12.00" for money in and out. */
export function formatSigned(amount: number): string {
  const sign = amount > 0.004 ? "+" : amount < -0.004 ? "−" : "";
  return `${sign}${formatCurrency(Math.abs(amount))}`;
}

export function parseMoney(raw: FormDataEntryValue | string | null | undefined): number | null {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const n = Number(s.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
