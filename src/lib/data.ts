import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { monthKey, monthRange, shiftMonth, today } from "@/lib/dates";
import { round2 } from "@/lib/utils";

/** Transfers between your own accounts are neither money in nor money out. */
export const NOT_TRANSFER: Prisma.TransactionWhereInput = {
  OR: [{ categoryId: null }, { category: { kind: { not: "transfer" } } }],
};

export async function accountBalances() {
  const accounts = await db.account.findMany({
    orderBy: [{ archived: "asc" }, { createdAt: "asc" }],
  });
  const sums = await db.transaction.groupBy({ by: ["accountId"], _sum: { amount: true }, _count: true });
  const byId = new Map(sums.map((s) => [s.accountId, s]));
  return accounts.map((a) => {
    const computed = round2(a.openingBalance + (byId.get(a.id)?._sum.amount ?? 0));
    return {
      ...a,
      count: byId.get(a.id)?._count ?? 0,
      computedBalance: computed,
      balance: a.bankBalance ?? computed,
    };
  });
}

export type AccountWithBalance = Awaited<ReturnType<typeof accountBalances>>[number];

export async function fundBalances(accounts?: AccountWithBalance[]) {
  const list = accounts ?? (await accountBalances());
  const accountBalance = new Map(list.map((a) => [a.id, a.balance]));
  const funds = await db.fund.findMany({
    where: { archived: false },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { account: { select: { name: true } } },
  });
  const sums = await db.fundMovement.groupBy({ by: ["fundId"], _sum: { amount: true } });
  const byId = new Map(sums.map((s) => [s.fundId, s._sum.amount ?? 0]));
  return funds.map((f) => ({
    ...f,
    balance: round2(f.accountId ? accountBalance.get(f.accountId) ?? 0 : byId.get(f.id) ?? 0),
  }));
}

export type FundWithBalance = Awaited<ReturnType<typeof fundBalances>>[number];

export async function monthTotals(start: Date, end: Date, extra: Prisma.TransactionWhereInput = {}) {
  const where = { date: { gte: start, lt: end }, AND: [NOT_TRANSFER, extra] };
  const [inn, out] = await Promise.all([
    db.transaction.aggregate({ where: { ...where, amount: { gt: 0 } }, _sum: { amount: true } }),
    db.transaction.aggregate({ where: { ...where, amount: { lt: 0 } }, _sum: { amount: true } }),
  ]);
  const moneyIn = round2(inn._sum.amount ?? 0);
  const moneyOut = round2(-(out._sum.amount ?? 0));
  return { moneyIn, moneyOut, net: round2(moneyIn - moneyOut) };
}

/** Money in and out for each of the last `months` months, oldest first. */
export async function monthlySeries(months: number, now = today()) {
  const thisMonth = monthKey(now);
  const firstKey = shiftMonth(thisMonth, -(months - 1));
  const [y, m] = firstKey.split("-").map(Number);
  const start = monthRange(y, m).start;

  const rows = await db.transaction.findMany({
    where: { date: { gte: start }, ...NOT_TRANSFER },
    select: { date: true, amount: true },
  });

  const series = new Map<string, { month: string; moneyIn: number; moneyOut: number }>();
  for (let i = 0; i < months; i++) {
    const key = shiftMonth(firstKey, i);
    series.set(key, { month: key, moneyIn: 0, moneyOut: 0 });
  }
  for (const r of rows) {
    const s = series.get(monthKey(r.date));
    if (!s) continue;
    if (r.amount > 0) s.moneyIn += r.amount;
    else s.moneyOut -= r.amount;
  }
  return [...series.values()].map((s) => ({
    ...s,
    moneyIn: round2(s.moneyIn),
    moneyOut: round2(s.moneyOut),
  }));
}

/** Average spending over the last three full months (or fewer, if that's all there is). */
export async function averageMonthlySpend(now = today()) {
  const series = await monthlySeries(4, now);
  const full = series.slice(0, 3).filter((s) => s.moneyOut > 0);
  if (!full.length) return 0;
  return round2(full.reduce((t, s) => t + s.moneyOut, 0) / full.length);
}

export async function spendingByCategory(start: Date, end: Date) {
  const groups = await db.transaction.groupBy({
    by: ["categoryId"],
    where: { date: { gte: start, lt: end }, amount: { lt: 0 }, ...NOT_TRANSFER },
    _sum: { amount: true },
  });
  // Refunds in a spending category reduce that category's spending
  const refunds = await db.transaction.groupBy({
    by: ["categoryId"],
    where: {
      date: { gte: start, lt: end },
      amount: { gt: 0 },
      category: { kind: "expense" },
    },
    _sum: { amount: true },
  });
  const refundBy = new Map(refunds.map((r) => [r.categoryId, r._sum.amount ?? 0]));
  const categories = await db.category.findMany();
  const catBy = new Map(categories.map((c) => [c.id, c]));

  const rows = groups.map((g) => {
    const cat = g.categoryId ? catBy.get(g.categoryId) : undefined;
    const spent = round2(-(g._sum.amount ?? 0) - (refundBy.get(g.categoryId) ?? 0));
    return {
      categoryId: g.categoryId,
      name: cat?.name ?? "Not sorted yet",
      color: cat?.color ?? "#3a4048",
      budget: cat?.monthlyBudget ?? null,
      spent: Math.max(0, spent),
    };
  });
  // Budgeted categories with nothing spent yet still show
  for (const c of categories) {
    if (c.monthlyBudget && !rows.some((r) => r.categoryId === c.id)) {
      rows.push({ categoryId: c.id, name: c.name, color: c.color, budget: c.monthlyBudget, spent: 0 });
    }
  }
  return rows.sort((a, b) => b.spent - a.spent);
}

export async function categoriesForSelect() {
  return db.category.findMany({
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, kind: true, color: true },
  });
}

export type CategoryOption = Awaited<ReturnType<typeof categoriesForSelect>>[number];

/** Regular payments and pay found in the last ~7 months, soonest first. */
export async function regularPayments(now = today()) {
  const { detectRecurring } = await import("@/lib/recurring");
  const rows = await db.transaction.findMany({
    where: { date: { gte: new Date(now.getTime() - 210 * 86_400_000) }, ...NOT_TRANSFER },
    select: { date: true, description: true, amount: true, categoryId: true },
  });
  return detectRecurring(rows, now);
}
