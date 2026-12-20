import Link from "next/link";
import { Plus, Settings2 } from "lucide-react";
import { Card, CardContent, CardHeader, PageHeader } from "@/components/ui/card";
import { Money, ProgressBar } from "@/components/ui/money";
import { buttonClass } from "@/components/ui/button";
import { MovementForm } from "@/components/funds/fund-forms";
import { accountBalances, averageMonthlySpend, fundBalances, type FundWithBalance } from "@/lib/data";
import { monthKey, monthLabel, today } from "@/lib/dates";
import { fundProgress, monthsCovered } from "@/lib/funds";
import { formatCurrency } from "@/lib/utils";
import { addMovement } from "./actions";

const KIND_LABEL: Record<string, string> = {
  emergency: "Emergency fund",
  travel: "Travel",
  savings: "Savings",
  other: "Fund",
};

export default async function FundsPage() {
  const now = today();
  const accounts = await accountBalances();
  const [funds, avgSpend] = await Promise.all([fundBalances(accounts), averageMonthlySpend(now)]);
  const total = funds.reduce((t, f) => t + f.balance, 0);

  return (
    <>
      <PageHeader title="Funds" description={<>Set aside so far: <Money value={total} whole className="font-medium text-ink" /></>}>
        <Link href="/funds/new" className={buttonClass()}>
          <Plus className="h-4 w-4" /> New fund
        </Link>
      </PageHeader>

      <div className="grid gap-x-12 lg:grid-cols-2">
        {funds.map((f) => (
          <FundCard key={f.id} fund={f} avgSpend={avgSpend} now={now} />
        ))}
      </div>
    </>
  );
}

function FundCard({ fund: f, avgSpend, now }: { fund: FundWithBalance; avgSpend: number; now: Date }) {
  const p = fundProgress(f, f.balance, now);
  const covered = f.kind === "emergency" ? monthsCovered(f.balance, avgSpend) : null;

  const lines: string[] = [];
  if (f.kind === "emergency" && avgSpend > 0) {
    lines.push(`You spend about ${formatCurrency(avgSpend, { whole: true })} a month, so this covers ${covered!.toFixed(1)} months.`);
    if (!p.target) {
      lines.push(`A common aim is 3–6 months: ${formatCurrency(avgSpend * 3, { whole: true })} to ${formatCurrency(avgSpend * 6, { whole: true })}.`);
    }
  }
  if (p.remaining != null && p.remaining > 0) {
    lines.push(`${formatCurrency(p.remaining, { whole: true })} to go.`);
    if (p.neededPerMonth != null && p.monthsLeft) {
      lines.push(`Put in ${formatCurrency(p.neededPerMonth, { whole: true })} a month to reach it in ${p.monthsLeft} month${p.monthsLeft === 1 ? "" : "s"}.`);
    } else if (p.neededPerMonth != null) {
      lines.push("The target date has passed.");
    }
    if (p.projectedDate) {
      lines.push(`At ${formatCurrency(f.monthlyContribution!, { whole: true })} a month you’ll get there around ${monthLabel(monthKey(p.projectedDate))}.`);
    }
  } else if (p.remaining === 0) {
    lines.push("Target reached.");
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: f.color }} />
          <div>
            <h2 className="text-xl font-semibold text-ink">{f.name}</h2>
            {KIND_LABEL[f.kind] && KIND_LABEL[f.kind].toLowerCase() !== f.name.toLowerCase() && (
              <p className="label mt-0.5">{KIND_LABEL[f.kind]}</p>
            )}
          </div>
        </div>
        <Link href={`/funds/${f.id}`} className={buttonClass("ghost", "sm")} aria-label={`Edit ${f.name}`}>
          <Settings2 className="h-4 w-4" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-baseline justify-between">
          <Money value={f.balance} className="text-2xl font-semibold" />
          {p.target != null && <span className="text-sm text-ink-muted">of {formatCurrency(p.target, { whole: true })}</span>}
        </div>
        {p.progress != null && <ProgressBar value={p.progress} color={f.color} />}
        {lines.length > 0 && (
          <ul className="space-y-0.5 text-sm text-ink-soft">
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        )}
        <div className="border-t border-line pt-3">
          {f.accountId ? (
            <p className="text-sm text-ink-muted">
              Follows the balance of <span className="font-medium text-ink-soft">{f.account?.name}</span>.
            </p>
          ) : (
            <MovementForm action={addMovement.bind(null, f.id)} />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
