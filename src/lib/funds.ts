/** Fund maths: how far along, how long it lasts, what to put in each month. */

export type FundProgress = {
  balance: number;
  target: number | null;
  /** 0–1, or null without a target */
  progress: number | null;
  remaining: number | null;
  /** Monthly amount needed to reach the target by the target date */
  neededPerMonth: number | null;
  /** Whole months until the target date (at least 1) */
  monthsLeft: number | null;
  /** At the planned contribution, the month the target is reached */
  projectedDate: Date | null;
};

export function monthsUntil(from: Date, to: Date): number {
  const months =
    (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth());
  const whole = to.getUTCDate() >= from.getUTCDate() ? months : months - 1;
  return Math.max(1, whole);
}

export function fundProgress(
  fund: { target: number | null; targetDate: Date | null; monthlyContribution: number | null },
  balance: number,
  now: Date
): FundProgress {
  const target = fund.target && fund.target > 0 ? fund.target : null;
  const remaining = target != null ? Math.max(0, target - balance) : null;
  const progress = target != null ? Math.min(1, Math.max(0, balance / target)) : null;

  let monthsLeft: number | null = null;
  let neededPerMonth: number | null = null;
  if (target != null && fund.targetDate) {
    monthsLeft = fund.targetDate > now ? monthsUntil(now, fund.targetDate) : 0;
    neededPerMonth = remaining! > 0 ? (monthsLeft > 0 ? remaining! / monthsLeft : remaining!) : 0;
  }

  let projectedDate: Date | null = null;
  if (remaining != null && remaining > 0 && fund.monthlyContribution && fund.monthlyContribution > 0) {
    const months = Math.ceil(remaining / fund.monthlyContribution);
    projectedDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + months, 1));
  }

  return { balance, target, progress, remaining, neededPerMonth, monthsLeft, projectedDate };
}

/** How many months of normal spending the emergency fund would cover. */
export function monthsCovered(balance: number, averageMonthlySpend: number): number | null {
  if (averageMonthlySpend <= 0) return null;
  return balance / averageMonthlySpend;
}
