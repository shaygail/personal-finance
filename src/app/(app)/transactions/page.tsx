import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Upload } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { Card, Empty, PageHeader, Stat } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Amount, Money } from "@/components/ui/money";
import { Button, buttonClass } from "@/components/ui/button";
import { CategoryCell } from "@/components/transactions/category-cell";
import { db } from "@/lib/db";
import { categoriesForSelect, monthTotals } from "@/lib/data";
import { formatDay, monthKey, monthLabel, parseMonthKey, shiftMonth, today } from "@/lib/dates";

type Search = { month?: string; account?: string; category?: string; type?: string; q?: string };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const month = parseMonthKey(sp.month) ? sp.month! : monthKey(today());
  const { start, end } = parseMonthKey(month)!;

  const filter: Prisma.TransactionWhereInput = {};
  if (sp.account) filter.accountId = sp.account;
  if (sp.category === "none") filter.categoryId = null;
  else if (sp.category) filter.categoryId = sp.category;
  if (sp.type === "in") filter.amount = { gt: 0 };
  if (sp.type === "out") filter.amount = { lt: 0 };
  if (sp.q?.trim()) filter.description = { contains: sp.q.trim(), mode: "insensitive" };

  const [transactions, totals, categories, accounts, unsorted] = await Promise.all([
    db.transaction.findMany({
      where: { date: { gte: start, lt: end }, ...filter },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: { account: { select: { name: true } }, category: { select: { kind: true } } },
    }),
    monthTotals(start, end, filter),
    categoriesForSelect(),
    db.account.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    db.transaction.count({ where: { date: { gte: start, lt: end }, categoryId: null } }),
  ]);

  const link = (overrides: Partial<Search>) => {
    const params = new URLSearchParams();
    const merged = { ...sp, month, ...overrides };
    for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
    return `/transactions?${params}`;
  };
  const filtered = Boolean(sp.account || sp.category || sp.type || sp.q);

  return (
    <>
      <PageHeader title="Money in & out" description="Everything coming into and going out of your accounts.">
        <Link href="/accounts#import" className={buttonClass("outline")}>
          <Upload className="h-4 w-4" /> Import
        </Link>
        <Link href="/transactions/new" className={buttonClass()}>
          <Plus className="h-4 w-4" /> Add
        </Link>
      </PageHeader>

      <div className="mb-4 flex items-center gap-2">
        <Link href={link({ month: shiftMonth(month, -1) })} className={buttonClass("outline", "sm")} aria-label="Previous month">
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <p className="min-w-36 text-center font-medium">{monthLabel(month)}</p>
        <Link href={link({ month: shiftMonth(month, 1) })} className={buttonClass("outline", "sm")} aria-label="Next month">
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-x-4">
        <Stat label="In" value={<Money value={totals.moneyIn} whole />} tone="in" />
        <Stat label="Out" value={<Money value={totals.moneyOut} whole />} />
        <Stat label="Left over" value={<Money value={totals.net} whole />} />
      </div>
      <p className="mt-2 text-xs text-ink-muted">Transfers between your own accounts aren’t counted as in or out.</p>

      <form className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5" action="/transactions">
        <input type="hidden" name="month" value={month} />
        <Input name="q" defaultValue={sp.q} placeholder="Search" className="col-span-2 sm:col-span-1" />
        <Select name="type" defaultValue={sp.type ?? ""}>
          <option value="">In and out</option>
          <option value="in">Money in</option>
          <option value="out">Money out</option>
        </Select>
        <Select name="account" defaultValue={sp.account ?? ""}>
          <option value="">All accounts</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
        <Select name="category" defaultValue={sp.category ?? ""}>
          <option value="">All categories</option>
          <option value="none">Not sorted</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <div className="col-span-2 flex gap-2 sm:col-span-1">
          <Button type="submit" variant="outline" className="flex-1">
            Filter
          </Button>
          {filtered && (
            <Link href={`/transactions?month=${month}`} className={buttonClass("ghost")}>
              Clear
            </Link>
          )}
        </div>
      </form>

      {unsorted > 0 && sp.category !== "none" && (
        <p className="mt-4 border-l-2 border-accent bg-paper-2 px-4 py-3 text-sm text-ink-soft">
          {unsorted} transaction{unsorted === 1 ? "" : "s"} this month {unsorted === 1 ? "isn’t" : "aren’t"} sorted yet.{" "}
          <Link href={link({ category: "none" })} className="font-medium underline">
            Sort them
          </Link>
        </p>
      )}

      <Card className="mt-6">
        {transactions.length === 0 ? (
          <Empty>Nothing here for {monthLabel(month)}.</Empty>
        ) : (
          <>
            {/* Column labels for wide screens */}
            <div className="label hidden grid-cols-[5rem_1fr_13rem_9rem_8rem] gap-4 border-b border-line py-3 md:grid">
              <span>Date</span>
              <span>Description</span>
              <span>Category</span>
              <span>Account</span>
              <span className="text-right">Amount</span>
            </div>
            <ul className="divide-y divide-line">
              {transactions.map((t) => (
                <li
                  key={t.id}
                  className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-3.5 md:grid-cols-[5rem_1fr_13rem_9rem_8rem] md:items-center md:py-2.5"
                >
                  <span className="hidden text-sm text-ink-muted md:block">{formatDay(t.date, { year: false })}</span>
                  <div className="min-w-0">
                    <Link href={`/transactions/${t.id}`} className="line-clamp-2 text-[15px] text-ink hover:underline md:text-sm">
                      {t.description}
                    </Link>
                    {t.note && <p className="truncate text-xs text-ink-muted">{t.note}</p>}
                  </div>
                  <Amount
                    value={t.amount}
                    className={`text-right text-[15px] font-medium md:order-last md:text-sm ${t.category?.kind === "transfer" ? "text-ink-muted" : ""}`}
                  />
                  <div className="col-span-2 flex min-w-0 items-center gap-2 text-xs text-ink-muted md:col-span-1 md:block">
                    <span className="shrink-0 md:hidden">{formatDay(t.date, { year: false })} ·</span>
                    <CategoryCell
                      transactionId={t.id}
                      description={t.description}
                      categoryId={t.categoryId}
                      categories={categories}
                    />
                  </div>
                  <span className="hidden truncate text-sm text-ink-muted md:block">{t.account.name}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </>
  );
}
