/**
 * Money moving between your own accounts is not money in or out.
 * Finds an outgoing line in one account and the same amount arriving in
 * another account within a few days.
 */

export type TransferCandidate = {
  id: string;
  accountId: string;
  date: Date;
  amount: number;
};

const WINDOW_MS = 3 * 86_400_000;

export function findTransferPairs(lines: TransferCandidate[]): [string, string][] {
  const outs = lines.filter((l) => l.amount < 0).sort((a, b) => +a.date - +b.date);
  const ins = lines.filter((l) => l.amount > 0).sort((a, b) => +a.date - +b.date);
  const used = new Set<string>();
  const pairs: [string, string][] = [];

  for (const o of outs) {
    let best: TransferCandidate | null = null;
    let bestGap = Infinity;
    for (const i of ins) {
      if (used.has(i.id) || i.accountId === o.accountId) continue;
      if (Math.abs(i.amount + o.amount) > 0.005) continue;
      const gap = Math.abs(+i.date - +o.date);
      if (gap <= WINDOW_MS && gap < bestGap) {
        best = i;
        bestGap = gap;
      }
    }
    if (best) {
      used.add(best.id);
      pairs.push([o.id, best.id]);
    }
  }
  return pairs;
}
