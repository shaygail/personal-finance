import Link from "next/link";
import { Card, CardContent, PageHeader } from "@/components/ui/card";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { buttonClass } from "@/components/ui/button";
import { db } from "@/lib/db";
import { categoriesForSelect } from "@/lib/data";
import { dayKey, today } from "@/lib/dates";
import { createTransaction } from "../actions";

export default async function NewTransactionPage() {
  const [accounts, categories] = await Promise.all([
    db.account.findMany({ where: { archived: false }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    categoriesForSelect(),
  ]);

  return (
    <div className="max-w-2xl">
      <PageHeader title="Add a transaction" description="For cash, or anything your bank doesn’t show yet." />
      <Card>
        <CardContent>
          {accounts.length === 0 ? (
            <div className="space-y-3 py-4">
              <p className="text-sm text-slate-600">Add an account first (it can be a “Cash” wallet).</p>
              <Link href="/accounts" className={buttonClass()}>
                Add an account
              </Link>
            </div>
          ) : (
            <TransactionForm
              action={createTransaction}
              accounts={accounts}
              categories={categories}
              submitLabel="Add"
              values={{ date: dayKey(today()), description: "", amount: "", direction: "out", accountId: accounts[0].id, categoryId: "", note: "" }}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
