import Link from "next/link";
import { Amount, CategoryDot } from "@/components/ui/money";
import { formatDay } from "@/lib/dates";

export type ListTransaction = {
  id: string;
  date: Date;
  description: string;
  amount: number;
  account: { name: string };
  category: { name: string; color: string } | null;
};

/** Compact list for the overview. */
export function TransactionList({ items }: { items: ListTransaction[] }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((t) => (
        <li key={t.id}>
          <Link href={`/transactions/${t.id}`} className="-mx-2 flex items-center gap-3 px-2 py-3 hover:bg-paper-2">
            <CategoryDot color={t.category?.color ?? "#3a4048"} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-ink">{t.description}</p>
              <p className="truncate text-xs text-ink-muted">
                {formatDay(t.date, { year: false })} · {t.category?.name ?? "Not sorted"} · {t.account.name}
              </p>
            </div>
            <Amount value={t.amount} className="text-sm font-medium" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
