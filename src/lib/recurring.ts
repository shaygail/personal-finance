/**
 * Spots regular payments (rent, subscriptions, pay) from past transactions
 * and predicts when each is due next.
 */
import { squash } from "./categorise";

export type RecurringInput = {
  date: Date;
  description: string;
  amount: number;
  categoryId?: string | null;
};

export type Frequency = "weekly" | "fortnightly" | "monthly";

export type Recurring = {
  key: string;
  label: string;
  frequency: Frequency;
  /** Typical amount, signed (negative = money out) */
  amount: number;
  lastDate: Date;
  nextDate: Date;
  count: number;
  categoryId: string | null;
};

const DAY = 86_400_000;

/** Description without card numbers, dates and reference noise. */
export function payeeKey(description: string): string {
  const first = description.split(" · ")[0] ?? description;
  return squash(first.replace(/\d+/g, " ")).slice(0, 24);
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function frequencyOf(gapDays: number): Frequency | null {
  if (gapDays >= 6 && gapDays <= 8) return "weekly";
  if (gapDays >= 13 && gapDays <= 15) return "fortnightly";
  if (gapDays >= 27 && gapDays <= 33) return "monthly";
  return null;
}

function addMonthsClamped(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

export function nextOccurrence(last: Date, frequency: Frequency, after: Date): Date {
  let next = last;
  do {
    next =
      frequency === "monthly"
        ? addMonthsClamped(next, 1)
        : new Date(next.getTime() + (frequency === "weekly" ? 7 : 14) * DAY);
  } while (next.getTime() < after.getTime());
  return next;
}

export function detectRecurring(
  txns: RecurringInput[],
  now: Date,
  opts: { minCount?: number } = {}
): Recurring[] {
  const minCount = opts.minCount ?? 3;
  const groups = new Map<string, RecurringInput[]>();
  for (const t of txns) {
    const key = `${payeeKey(t.description)}|${t.amount < 0 ? "out" : "in"}`;
    if (key.startsWith("|")) continue;
    const list = groups.get(key) ?? [];
    list.push(t);
    groups.set(key, list);
  }

  const result: Recurring[] = [];
  for (const [key, list] of groups) {
    if (list.length < minCount) continue;
    const sorted = [...list].sort((a, b) => +a.date - +b.date);
    // One per day: two coffees on a Monday are not a pattern
    const byDay = sorted.filter((t, i) => i === 0 || +t.date - +sorted[i - 1].date >= DAY);
    if (byDay.length < minCount) continue;

    const recent = byDay.slice(-6);
    const gaps = recent.slice(1).map((t, i) => (+t.date - +recent[i].date) / DAY);
    const frequency = frequencyOf(median(gaps));
    if (!frequency) continue;
    // Most gaps must fit the same pattern
    const fitting = gaps.filter((g) => frequencyOf(g) === frequency).length;
    if (fitting / gaps.length < 0.66) continue;

    const amounts = recent.map((t) => t.amount);
    const typical = median(amounts);
    const steady = amounts.filter((a) => Math.abs(a - typical) <= Math.max(2, Math.abs(typical) * 0.2)).length;
    if (steady / amounts.length < 0.66) continue;

    const last = recent[recent.length - 1];
    const maxGap = frequency === "monthly" ? 45 : frequency === "fortnightly" ? 21 : 11;
    // Stopped happening — probably cancelled
    if ((now.getTime() - last.date.getTime()) / DAY > maxGap) continue;

    result.push({
      key,
      label: (last.description.split(" · ")[0] ?? last.description).trim(),
      frequency,
      amount: Math.round(typical * 100) / 100,
      lastDate: last.date,
      nextDate: nextOccurrence(last.date, frequency, now),
      count: byDay.length,
      categoryId: last.categoryId ?? null,
    });
  }

  return result.sort((a, b) => +a.nextDate - +b.nextDate);
}

/** Monthly cost of a regular payment. */
export function monthlyEquivalent(r: Pick<Recurring, "amount" | "frequency">): number {
  const perYear = r.frequency === "weekly" ? 52 : r.frequency === "fortnightly" ? 26 : 12;
  return (r.amount * perYear) / 12;
}
