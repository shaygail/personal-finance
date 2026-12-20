import { Card, CardContent, PageHeader } from "@/components/ui/card";
import { FundForm } from "@/components/funds/fund-forms";
import { db } from "@/lib/db";
import { createFund } from "../actions";

export default async function NewFundPage() {
  const accounts = await db.account.findMany({ where: { archived: false }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } });
  return (
    <div className="max-w-2xl">
      <PageHeader title="New fund" />
      <Card>
        <CardContent>
          <FundForm
            isNew
            action={createFund}
            accounts={accounts}
            values={{ name: "", kind: "savings", target: "", targetDate: "", monthlyContribution: "", accountId: "", color: "#059669" }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
