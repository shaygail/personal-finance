import { db } from "@/lib/db";
import { matchRule } from "@/lib/categorise";
import { findTransferPairs } from "@/lib/transfers";
import { addDays, today } from "@/lib/dates";

export type IncomingLine = {
  date: Date;
  description: string;
  amount: number;
  fingerprint?: string;
  externalId?: string;
};

/** Adds new lines to an account, sorting each into a category by your rules. Duplicates are skipped. */
export async function addLines(
  accountId: string,
  lines: IncomingLine[],
  source: "import" | "akahu",
  importBatchId?: string
): Promise<{ inserted: number; skipped: number }> {
  if (!lines.length) return { inserted: 0, skipped: 0 };
  const rules = await db.rule.findMany({ select: { pattern: true, categoryId: true } });

  const result = await db.transaction.createMany({
    data: lines.map((l) => ({
      accountId,
      date: l.date,
      description: l.description.slice(0, 300),
      amount: l.amount,
      categoryId: matchRule(l.description, rules)?.categoryId ?? null,
      source,
      fingerprint: l.fingerprint ?? null,
      externalId: l.externalId ?? null,
      importBatchId: importBatchId ?? null,
    })),
    skipDuplicates: true,
  });

  const earliest = lines.reduce((m, l) => (l.date < m ? l.date : m), lines[0].date);
  await markTransfers(addDays(earliest, -5));
  return { inserted: result.count, skipped: lines.length - result.count };
}

/** Marks unsorted money moving between your own accounts as a transfer. */
export async function markTransfers(since: Date = addDays(today(), -120)): Promise<number> {
  const transfer = await db.category.findFirst({ where: { kind: "transfer" }, orderBy: { sortOrder: "asc" } });
  if (!transfer) return 0;

  const accounts = await db.account.count();
  if (accounts < 2) return 0;

  const candidates = await db.transaction.findMany({
    // Unsorted lines, plus lines already marked as a transfer whose other half is unsorted
    where: {
      date: { gte: since },
      OR: [{ categoryId: null }, { categoryId: transfer.id }],
    },
    select: { id: true, accountId: true, date: true, amount: true, categoryId: true },
  });
  const pairs = findTransferPairs(candidates).filter(([a, b]) => {
    const unsorted = (id: string) => candidates.find((c) => c.id === id)?.categoryId == null;
    return unsorted(a) || unsorted(b);
  });
  if (!pairs.length) return 0;
  await db.transaction.updateMany({
    where: { id: { in: pairs.flat() } },
    data: { categoryId: transfer.id },
  });
  return pairs.length;
}

/** Re-sort every unsorted transaction with the current rules. */
export async function applyRulesToUnsorted(): Promise<number> {
  const rules = await db.rule.findMany({ select: { pattern: true, categoryId: true } });
  const unsorted = await db.transaction.findMany({
    where: { categoryId: null },
    select: { id: true, description: true },
  });
  const byCategory = new Map<string, string[]>();
  for (const t of unsorted) {
    const hit = matchRule(t.description, rules);
    if (!hit) continue;
    const ids = byCategory.get(hit.categoryId) ?? [];
    ids.push(t.id);
    byCategory.set(hit.categoryId, ids);
  }
  let count = 0;
  for (const [categoryId, ids] of byCategory) {
    const r = await db.transaction.updateMany({ where: { id: { in: ids } }, data: { categoryId } });
    count += r.count;
  }
  return count;
}
