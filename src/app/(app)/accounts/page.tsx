import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui/card";
import { Money } from "@/components/ui/money";
import { EditAccountForm, ImportForm, NewAccountForm, SyncButton } from "@/components/accounts/account-forms";
import { db } from "@/lib/db";
import { accountBalances } from "@/lib/data";
import { isAkahuConfigured } from "@/lib/akahu/client";
import { formatDay } from "@/lib/dates";
import { formatCurrency } from "@/lib/utils";
import { createAccount, importCsv, runAkahuSync, undoImport, updateAccount } from "./actions";

const KIND: Record<string, string> = { everyday: "Everyday", savings: "Savings", credit: "Credit card", cash: "Cash", other: "Other" };

export default async function AccountsPage() {
  const [accounts, imports, lastSync] = await Promise.all([
    accountBalances(),
    db.importBatch.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { account: { select: { name: true } } } }),
    db.syncLog.findFirst({ orderBy: { startedAt: "desc" } }),
  ]);
  const akahu = isAkahuConfigured();
  const visible = accounts.filter((a) => !a.archived);

  return (
    <>
      <PageHeader title="Accounts" description="Your bank accounts, cards and cash, and where their transactions come from." />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((a) => (
          <Card key={a.id} className="px-5 py-4">
            <p className="text-sm font-medium">{a.name}</p>
            <p className="text-xs text-slate-500">
              {[KIND[a.kind], a.institution, a.formattedAccount].filter(Boolean).join(" · ")}
            </p>
            <Money value={a.balance} className="mt-2 block text-xl font-semibold" />
            <p className="mt-1 text-xs text-slate-500">
              {a.bankBalanceAt ? `Bank balance at ${formatDay(a.bankBalanceAt)}` : `${a.count} transactions`}
            </p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card id="import">
          <CardHeader>
            <CardTitle>Import a bank statement</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600">
              In internet banking, export your transactions as <strong>CSV</strong> and upload the file here. Works with
              ANZ, ASB, BNZ, Kiwibank, Westpac and most other banks.
            </p>
            {visible.length ? (
              <ImportForm action={importCsv} accounts={visible.map((a) => ({ id: a.id, name: a.name }))} />
            ) : (
              <p className="text-sm text-slate-500">Add an account first.</p>
            )}
            {imports.length > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Recent imports</p>
                <ul className="space-y-1.5 text-sm">
                  {imports.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate">
                        {b.filename} <span className="text-slate-500">→ {b.account.name} · {b.inserted} added</span>
                      </span>
                      <form action={undoImport.bind(null, b.id)}>
                        <button className="text-xs text-red-600 hover:underline">Undo</button>
                      </form>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Live bank feed (Akahu)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-slate-600">
            {akahu ? (
              <>
                <p>Connected. Your accounts and transactions come in from Akahu.</p>
                {lastSync && (
                  <p className="text-xs text-slate-500">
                    Last sync {formatDay(lastSync.startedAt)}:{" "}
                    {lastSync.status === "success" ? `${lastSync.inserted} new` : lastSync.message ?? lastSync.status}
                  </p>
                )}
                <SyncButton action={runAkahuSync} />
                <p className="text-xs text-slate-500">
                  Use either the feed or CSV imports for an account, not both, or lines may show twice.
                </p>
              </>
            ) : (
              <>
                <p>
                  For transactions that arrive by themselves, create a free personal app at{" "}
                  <span className="font-medium">my.akahu.nz/developers</span>, connect your bank, and set{" "}
                  <code className="bg-slate-100 px-1">AKAHU_APP_TOKEN</code> and{" "}
                  <code className="bg-slate-100 px-1">AKAHU_USER_TOKEN</code> on the server.
                </p>
                <p>Until then, CSV imports work just as well, a bit less often.</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Add an account</CardTitle>
        </CardHeader>
        <CardContent>
          <NewAccountForm action={createAccount} />
        </CardContent>
      </Card>

      {accounts.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Edit accounts</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100">
            {accounts.map((a) => (
              <div key={a.id} className="py-3 first:pt-0 last:pb-0">
                <p className="mb-2 text-xs text-slate-500">
                  {a.name}: worked out from transactions {formatCurrency(a.computedBalance)}
                  {a.archived ? " · hidden" : ""}
                </p>
                <EditAccountForm
                  action={updateAccount.bind(null, a.id)}
                  name={a.name}
                  openingBalance={a.openingBalance}
                  archived={a.archived}
                  linked={Boolean(a.akahuAccountId)}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  );
}
