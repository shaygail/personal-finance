import { notFound } from "next/navigation";
import { Card, CardContent, PageHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { db } from "@/lib/db";
import { categoriesForSelect } from "@/lib/data";
import { dayKey } from "@/lib/dates";
import { deleteTransaction, updateTransaction } from "../actions";

export default async function EditTransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [t, accounts, categories] = await Promise.all([
    db.transaction.findUnique({ where: { id } }),
    db.account.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    categoriesForSelect(),
  ]);
  if (!t) notFound();

  return (
    <div className="max-w-2xl">
      <PageHeader title="Transaction" />
      <Card>
        <CardContent>
          <TransactionForm
            action={updateTransaction.bind(null, t.id)}
            accounts={accounts}
            categories={categories}
            bankLine={t.source !== "manual"}
            submitLabel="Save"
            values={{
              date: dayKey(t.date),
              description: t.description,
              amount: Math.abs(t.amount).toFixed(2),
              direction: t.amount > 0 ? "in" : "out",
              accountId: t.accountId,
              categoryId: t.categoryId ?? "",
              note: t.note ?? "",
            }}
          />
        </CardContent>
      </Card>
      <form action={deleteTransaction.bind(null, t.id)} className="mt-4">
        <Button type="submit" variant="ghost" className="text-danger hover:bg-danger/10">
          Delete this transaction
        </Button>
      </form>
    </div>
  );
}
