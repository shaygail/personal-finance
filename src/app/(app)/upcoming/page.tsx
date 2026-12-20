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
      <div className="grid grid-cols-2 gap-x-6">
        <Stat label="Regular money in" value={<Money value={monthlyIn} whole />} hint="A month" tone="in" />
        <Stat label="Regular bills" value={<Money value={monthlyOut} whole />} hint="A month" />
      </div>

      <Card className="mt-12">
        <CardHeader>
          <CardTitle>Next 30 days</CardTitle>
        </CardHeader>
        {next30.length === 0 ? (
          <Empty>Nothing regular due in the next 30 days.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {next30.map((r) => (
              <li key={r.key} className="flex items-center gap-4 py-3.5">
                <div className="w-24 shrink-0">
                  <p className="text-sm font-medium">{formatWeekday(r.nextDate)}</p>
                  <p className="text-xs text-ink-muted">{when(r, now)}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{r.label}</p>
                  <p className="text-xs text-ink-muted">{FREQ[r.frequency]}</p>
                </div>
                <Amount value={r.amount} className="text-sm font-medium" />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="mt-12">
        <CardHeader>
          <CardTitle>All regular payments</CardTitle>
        </CardHeader>
        {all.length === 0 ? (
          <Empty>Import a few months of transactions and regular payments will show up here.</Empty>
        ) : (
          <div className="table-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="label border-b border-line text-left">
                  <th className="py-2.5 pr-4 font-medium">Payee</th>
                  <th className="py-2.5 pr-4 font-medium">How often</th>
                  <th className="py-2.5 pr-4 font-medium">Last</th>
                  <th className="py-2.5 pr-4 font-medium">Next</th>
                  <th className="py-2.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {all.map((r) => (
                  <tr key={r.key} className="border-b border-line last:border-0">
                    <td className="py-2.5 pr-4">{r.label}</td>
                    <td className="py-2.5 pr-4 text-ink-soft">{FREQ[r.frequency]}</td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-ink-soft">{formatDay(r.lastDate, { year: false })}</td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-ink-soft">{formatDay(r.nextDate, { year: false })}</td>
                    <td className="py-2.5 text-right">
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
