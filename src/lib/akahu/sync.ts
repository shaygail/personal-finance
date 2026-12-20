import { db } from "@/lib/db";
import { isAkahuConfigured, listAccountTransactions, listAccounts, AkahuError } from "@/lib/akahu/client";
import { addLines } from "@/lib/ingest";
import { addDays, nzDayKey, parseDayKey } from "@/lib/dates";

const HISTORY_DAYS = 365;
/** Re-read recent days so late bank lines still arrive */
const OVERLAP_DAYS = 14;
const WINDOW_DAYS = 90;

export type SyncResult = {
  ok: boolean;
  status: "success" | "error" | "not_configured";
  inserted: number;
  accounts: number;
  message?: string;
};

function kindOf(type?: string): string {
  switch ((type ?? "").toUpperCase()) {
    case "SAVINGS":
    case "TERMDEPOSIT":
    case "KIWISAVER":
    case "INVESTMENT":
      return "savings";
    case "CREDITCARD":
    case "LOAN":
      return "credit";
    default:
      return "everyday";
  }
}

export async function syncAkahu(): Promise<SyncResult> {
  if (!isAkahuConfigured()) {
    return { ok: false, status: "not_configured", inserted: 0, accounts: 0, message: "Akahu tokens are not set." };
  }

  const log = await db.syncLog.create({ data: {} });
  let inserted = 0;
  try {
    const remote = await listAccounts();
    const now = new Date();

    for (const a of remote) {
      const data = {
        name: a.name,
        formattedAccount: a.formatted_account ?? null,
        bankBalance: a.balance?.current ?? null,
        bankBalanceAt: a.refreshed?.balance ? new Date(a.refreshed.balance) : now,
      };
      const account = await db.account.upsert({
        where: { akahuAccountId: a._id },
        create: { ...data, akahuAccountId: a._id, kind: kindOf(a.type), institution: "Akahu" },
        update: data,
      });
      if (account.archived) continue;

      const start = account.lastSyncedAt
        ? addDays(account.lastSyncedAt, -OVERLAP_DAYS)
        : addDays(now, -HISTORY_DAYS);

      const items = [];
      for (let from = start; from < now; ) {
        const to = new Date(Math.min(addDays(from, WINDOW_DAYS).getTime(), now.getTime()));
        items.push(...(await listAccountTransactions(a._id, from, to)));
        from = to;
      }

      const result = await addLines(
        account.id,
        items.map((t) => ({
          date: parseDayKey(nzDayKey(new Date(t.date)))!,
          description: [t.merchant?.name ?? t.description, t.meta?.particulars, t.meta?.reference]
            .filter((x, i, arr) => x && arr.indexOf(x) === i)
            .join(" · "),
          amount: t.amount,
          externalId: t._id,
        })),
        "akahu"
      );
      inserted += result.inserted;
      await db.account.update({ where: { id: account.id }, data: { lastSyncedAt: now } });
    }

    await db.syncLog.update({
      where: { id: log.id },
      data: { status: "success", finishedAt: new Date(), inserted },
    });
    return { ok: true, status: "success", inserted, accounts: remote.length };
  } catch (e) {
    const message =
      e instanceof AkahuError && e.kind === "auth"
        ? "Akahu refused the tokens. Check AKAHU_APP_TOKEN and AKAHU_USER_TOKEN."
        : e instanceof Error
          ? e.message.slice(0, 200)
          : "Sync failed";
    await db.syncLog.update({
      where: { id: log.id },
      data: { status: "error", finishedAt: new Date(), inserted, message },
    });
    return { ok: false, status: "error", inserted, accounts: 0, message };
  }
}
