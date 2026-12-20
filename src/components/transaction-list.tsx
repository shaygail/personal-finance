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
    <ul className="divide-y divide-slate-100">
      {items.map((t) => (
        <li key={t.id}>
          <Link href={`/transactions/${t.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
            <CategoryDot color={t.category?.color ?? "#d4d4d4"} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-slate-900">{t.description}</p>
              <p className="truncate text-xs text-slate-500">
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
