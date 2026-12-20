import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, Empty, PageHeader } from "@/components/ui/card";
import { Amount } from "@/components/ui/money";
import { Button } from "@/components/ui/button";
import { FundForm } from "@/components/funds/fund-forms";
import { db } from "@/lib/db";
import { dayKey, formatDay } from "@/lib/dates";
import { archiveFund, deleteMovement, updateFund } from "../actions";

export default async function FundPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [fund, accounts] = await Promise.all([
    db.fund.findUnique({ where: { id }, include: { movements: { orderBy: { date: "desc" } } } }),
    db.account.findMany({ where: { archived: false }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!fund) notFound();

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title={fund.name} />
      <Card>
        <CardContent>
          <FundForm
            action={updateFund.bind(null, fund.id)}
            accounts={accounts}
            values={{
              name: fund.name,
              kind: fund.kind,
              target: fund.target?.toString() ?? "",
              targetDate: fund.targetDate ? dayKey(fund.targetDate) : "",
              monthlyContribution: fund.monthlyContribution?.toString() ?? "",
              accountId: fund.accountId ?? "",
              color: fund.color,
            }}
          />
        </CardContent>
      </Card>

      {!fund.accountId && (
        <Card>
          <CardHeader>
            <CardTitle>History</CardTitle>
          </CardHeader>
          {fund.movements.length === 0 ? (
            <Empty>Nothing added yet.</Empty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {fund.movements.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">{m.note ?? (m.amount > 0 ? "Added" : "Taken out")}</p>
                    <p className="text-xs text-slate-500">{formatDay(m.date)}</p>
                  </div>
                  <Amount value={m.amount} className="text-sm" />
                  <form action={deleteMovement.bind(null, m.id)}>
                    <button type="submit" className="p-1.5 text-slate-400 hover:text-red-600" aria-label="Delete">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <form action={archiveFund.bind(null, fund.id)}>
        <Button type="submit" variant="ghost" className="text-red-600 hover:bg-red-50">
          Remove this fund
        </Button>
      </form>
    </div>
  );
}
