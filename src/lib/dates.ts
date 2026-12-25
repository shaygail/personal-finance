/**
 * Dates are bank days. A transaction's date is stored at 12:00 UTC of its day,
 * so it never slips into the day before or after in New Zealand time.
 */

export const TIME_ZONE = "Pacific/Auckland";
const DAY_MS = 86_400_000;

/** 12:00 UTC on the given calendar day. */
export function dayToDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 12));
}

/** "2026-12-20" → Date at 12:00 UTC, or null. */
export function parseDayKey(key: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
  if (!m) return null;
  const d = dayToDate(Number(m[1]), Number(m[2]), Number(m[3]));
  return d.getUTCDate() === Number(m[3]) ? d : null;
}

export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Today's date in New Zealand, as a bank day. */
export function today(now: Date = new Date()): Date {
  return parseDayKey(nzDayKey(now))!;
}

/** The New Zealand calendar day of an instant, e.g. an Akahu timestamp. */
export function nzDayKey(instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}

/** "2026-12" */
export function monthKey(date: Date): string {
  return date.toISOString().slice(0, 7);
}

export function parseMonthKey(key: string | undefined | null): { start: Date; end: Date } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(String(key ?? ""));
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return monthRange(year, month);
}

/** [start, end) for a calendar month. */
export function monthRange(year: number, month: number): { start: Date; end: Date } {
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
}

export function shiftMonth(key: string, by: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return monthKey(d);
}

export function monthLabel(key: string, opts: { short?: boolean } = {}): string {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-NZ", {
    month: opts.short ? "short" : "long",
    year: opts.short ? undefined : "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export function formatDay(date: Date | string, opts: { year?: boolean } = {}): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-NZ", {
    day: "numeric",
    month: "short",
    year: opts.year === false ? undefined : "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function formatWeekday(date: Date): string {
  return new Intl.DateTimeFormat("en-NZ", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}
