import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, Empty, PageHeader, Stat } from "@/components/ui/card";
import { Amount, CategoryDot, Money, ProgressBar } from "@/components/ui/money";
import { InOutChart } from "@/components/charts/in-out-chart";
import { TransactionList } from "@/components/transaction-list";
import { buttonClass } from "@/components/ui/button";
import { db } from "@/lib/db";
import {
  accountBalances,
  averageMonthlySpend,
  fundBalances,
  monthTotals,
  monthlySeries,
  regularPayments,
  spendingByCategory,
} from "@/lib/data";
import { addDays, formatWeekday, monthKey, monthLabel, parseMonthKey, today } from "@/lib/dates";
import { fundProgress, monthsCovered } from "@/lib/funds";
import { formatCurrency } from "@/lib/utils";

export default async function OverviewPage() {
  const now = today();
  const thisMonth = monthKey(now);
  const { start, end } = parseMonthKey(thisMonth)!;

  const accounts = await accountBalances();
  const [funds, totals, series, avgSpend, categories, recurring, recent] = await Promise.all([
    fundBalances(accounts),
    monthTotals(start, end),
    monthlySeries(6, now),
    averageMonthlySpend(now),
    spendingByCategory(start, end),
    regularPayments(now),
    db.transaction.findMany({
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 8,
      include: { account: { select: { name: true } }, category: { select: { name: true, color: true } } },
    }),
  ]);

  const active = accounts.filter((a) => !a.archived);
  const total = active.reduce((t, a) => t + a.balance, 0);
  const soon = recurring.filter((r) => r.nextDate <= addDays(now, 14));
  const dayOfMonth = now.getUTCDate();

  if (!active.length) {
    return (
      <>
        <PageHeader title="Overview" />
        <Card>
          <CardContent className="space-y-3 py-8 text-center">
            <p className="text-lg font-medium">Start by adding an account</p>
            <p className="mx-auto max-w-md text-sm text-slate-500">
              Add your everyday account, then upload a CSV statement from your bank’s internet banking, or connect
              Akahu for a live feed.
            </p>
            <Link href="/accounts" className={buttonClass()}>
              Add an account
            </Link>
          </CardContent>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Overview" description={`${monthLabel(thisMonth)} so far · day ${dayOfMonth}`} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="All accounts" value={<Money value={total} whole />} hint={`${active.length} account${active.length === 1 ? "" : "s"}`} />
        <Stat label="Money in" value={<Money value={totals.moneyIn} whole />} tone="in" hint="This month" />
        <Stat label="Money out" value={<Money value={totals.moneyOut} whole />} hint="This month" />
        <Stat
          label="Left over"
          value={<Money value={totals.net} whole />}
          hint={totals.net >= 0 ? "In minus out" : "More out than in so far"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>In and out, last 6 months</CardTitle>
            <Link href="/transactions" className="text-sm text-emerald-700 hover:underline">
              Details
            </Link>
          </CardHeader>
          <CardContent>
            <InOutChart data={series.map((s) => ({ ...s, label: monthLabel(s.month, { short: true }) }))} />
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-slate-500">Show as a table</summary>
              <table className="tabular mt-2 w-full text-left">
                <thead className="text-xs text-slate-500">
                  <tr>
                    <th className="py-1 font-medium">Month</th>
                    <th className="py-1 text-right font-medium">In</th>
                    <th className="py-1 text-right font-medium">Out</th>
                    <th className="py-1 text-right font-medium">Left over</th>
                  </tr>
                </thead>
                <tbody>
                  {series.map((s) => (
                    <tr key={s.month} className="border-t border-slate-100">
                      <td className="py-1">{monthLabel(s.month)}</td>
                      <td className="py-1 text-right">{formatCurrency(s.moneyIn)}</td>
                      <td className="py-1 text-right">{formatCurrency(s.moneyOut)}</td>
                      <td className="py-1 text-right">{formatCurrency(s.moneyIn - s.moneyOut)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Funds</CardTitle>
            <Link href="/funds" className="text-sm text-emerald-700 hover:underline">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-5">
            {funds.length === 0 && <p className="text-sm text-slate-500">No funds yet.</p>}
            {funds.map((f) => {
              const p = fundProgress(f, f.balance, now);
              const covered = f.kind === "emergency" ? monthsCovered(f.balance, avgSpend) : null;
              return (
                <div key={f.id}>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-medium">{f.name}</p>
                    <p className="text-sm">
                      <Money value={f.balance} whole />
                      {p.target != null && (
                        <span className="text-slate-500"> / {formatCurrency(p.target, { whole: true })}</span>
                      )}
                    </p>
                  </div>
                  {p.progress != null && <ProgressBar value={p.progress} color={f.color} className="mt-1.5" />}
                  <p className="mt-1 text-xs text-slate-500">
                    {covered != null
                      ? `Covers ${covered.toFixed(1)} months of spending`
                      : p.neededPerMonth
                        ? `${formatCurrency(p.neededPerMonth, { whole: true })} a month to stay on track`
                        : p.progress != null
                          ? `${Math.round(p.progress * 100)}% there`
                          : "No target set"}
                  </p>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Coming up</CardTitle>
            <Link href="/upcoming" className="text-sm text-emerald-700 hover:underline">
              All
            </Link>
          </CardHeader>
          {soon.length === 0 ? (
            <Empty>Nothing regular due in the next two weeks.</Empty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {soon.slice(0, 7).map((r) => (
                <li key={r.key} className="flex items-center justify-between gap-3 px-5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm">{r.label}</p>
                    <p className="text-xs text-slate-500">{formatWeekday(r.nextDate)}</p>
                  </div>
                  <Amount value={r.amount} className="text-sm" />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Spending this month</CardTitle>
          </CardHeader>
          {categories.length === 0 ? (
            <Empty>No spending yet this month.</Empty>
          ) : (
            <CardContent className="space-y-3">
              {categories.slice(0, 8).map((c) => (
                <Link
                  key={c.categoryId ?? "none"}
                  href={`/transactions?month=${thisMonth}&category=${c.categoryId ?? "none"}`}
                  className="block"
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <CategoryDot color={c.color} />
                      <span className="truncate">{c.name}</span>
                    </span>
                    <span className="tabular whitespace-nowrap">
                      {formatCurrency(c.spent, { whole: true })}
                      {c.budget != null && (
                        <span className="text-slate-500"> / {formatCurrency(c.budget, { whole: true })}</span>
                      )}
                    </span>
                  </div>
                  {c.budget != null && (
                    <ProgressBar
                      value={c.spent / c.budget}
                      color={c.spent > c.budget ? "#dc2626" : c.color}
                      className="mt-1 h-1.5"
                    />
                  )}
                </Link>
              ))}
            </CardContent>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Latest</CardTitle>
            <Link href="/transactions" className="inline-flex items-center gap-1 text-sm text-emerald-700 hover:underline">
              All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          {recent.length ? <TransactionList items={recent} /> : <Empty>No transactions yet.</Empty>}
        </Card>
      </div>
    </>
  );
}
