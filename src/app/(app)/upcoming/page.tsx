import { Card, CardHeader, CardTitle, Empty, PageHeader, Stat } from "@/components/ui/card";
import { Amount, Money } from "@/components/ui/money";
import { regularPayments } from "@/lib/data";
import { addDays, daysBetween, formatDay, formatWeekday, today } from "@/lib/dates";
import { monthlyEquivalent, type Recurring } from "@/lib/recurring";

const FREQ = { weekly: "Weekly", fortnightly: "Fortnightly", monthly: "Monthly" } as const;

function when(r: Recurring, now: Date) {
  const days = daysBetween(now, r.nextDate);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

export default async function UpcomingPage() {
  const now = today();
  const all = await regularPayments(now);
  const next30 = all.filter((r) => r.nextDate <= addDays(now, 30));
  const bills = all.filter((r) => r.amount < 0);
  const income = all.filter((r) => r.amount > 0);
  const monthlyOut = -bills.reduce((t, r) => t + monthlyEquivalent(r), 0);
  const monthlyIn = income.reduce((t, r) => t + monthlyEquivalent(r), 0);

  return (
    <>
      <PageHeader
        title="Coming up"
        description="Regular payments and pay, worked out from your past transactions. Something needs three payments before it shows here."
      />
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Regular money in" value={<Money value={monthlyIn} whole />} hint="A month" tone="in" />
        <Stat label="Regular bills" value={<Money value={monthlyOut} whole />} hint="A month" />
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Next 30 days</CardTitle>
        </CardHeader>
        {next30.length === 0 ? (
          <Empty>Nothing regular due in the next 30 days.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {next30.map((r) => (
              <li key={r.key} className="flex items-center gap-4 px-5 py-3">
                <div className="w-24 shrink-0">
                  <p className="text-sm font-medium">{formatWeekday(r.nextDate)}</p>
                  <p className="text-xs text-slate-500">{when(r, now)}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{r.label}</p>
                  <p className="text-xs text-slate-500">{FREQ[r.frequency]}</p>
                </div>
                <Amount value={r.amount} className="text-sm font-medium" />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>All regular payments</CardTitle>
        </CardHeader>
        {all.length === 0 ? (
          <Empty>Import a few months of transactions and regular payments will show up here.</Empty>
        ) : (
          <div className="table-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="px-5 py-2.5 font-medium">Payee</th>
                  <th className="px-5 py-2.5 font-medium">How often</th>
                  <th className="px-5 py-2.5 font-medium">Last</th>
                  <th className="px-5 py-2.5 font-medium">Next</th>
                  <th className="px-5 py-2.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {all.map((r) => (
                  <tr key={r.key} className="border-b border-slate-100 last:border-0">
                    <td className="px-5 py-2.5">{r.label}</td>
                    <td className="px-5 py-2.5 text-slate-600">{FREQ[r.frequency]}</td>
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-600">{formatDay(r.lastDate, { year: false })}</td>
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-600">{formatDay(r.nextDate, { year: false })}</td>
                    <td className="px-5 py-2.5 text-right">
                      <Amount value={r.amount} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
