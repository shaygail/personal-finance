"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertUser } from "@/lib/session";
import { parseMoney } from "@/lib/utils";
import { parseStatementCsv } from "@/lib/import/csv";
import { addLines } from "@/lib/ingest";
import { parseDayKey } from "@/lib/dates";
import { syncAkahu } from "@/lib/akahu/sync";

export type AccountFormState = { error?: string; ok?: string } | undefined;

const KINDS = ["everyday", "savings", "credit", "cash", "other"];

export async function createAccount(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  await assertUser();
  const name = String(formData.get("name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "everyday");
  const institution = String(formData.get("institution") ?? "").trim() || null;
  const openingBalance = parseMoney(formData.get("openingBalance")) ?? 0;
  if (!name) return { error: "Give the account a name." };
  if (!KINDS.includes(kind)) return { error: "Pick a type." };
  await db.account.create({ data: { name, kind, institution, openingBalance } });
  revalidatePath("/", "layout");
  return { ok: `Added ${name}.` };
}

export async function updateAccount(id: string, _prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  await assertUser();
  const name = String(formData.get("name") ?? "").trim();
  const openingBalance = parseMoney(formData.get("openingBalance"));
  const archived = formData.get("archived") === "on";
  if (!name) return { error: "Give the account a name." };
  await db.account.update({
    where: { id },
    data: { name, archived, ...(openingBalance != null ? { openingBalance } : {}) },
  });
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

export async function deleteAccount(id: string) {
  await assertUser();
  await db.account.delete({ where: { id } });
  revalidatePath("/", "layout");
}

export async function importCsv(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  await assertUser();
  const accountId = String(formData.get("accountId") ?? "");
  const file = formData.get("file");
  if (!accountId) return { error: "Pick the account this statement is for." };
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a CSV file." };
  if (file.size > 5_000_000) return { error: "That file is too big (5 MB max)." };

  const { lines, warnings } = parseStatementCsv(await file.text());
  if (!lines.length) return { error: warnings.join(" ") || "No transactions found." };

  const batch = await db.importBatch.create({ data: { accountId, filename: file.name.slice(0, 200) } });
  const result = await addLines(
    accountId,
    lines.map((l) => ({ date: parseDayKey(l.day)!, description: l.description, amount: l.amount, fingerprint: l.fingerprint })),
    "import",
    batch.id
  );
  await db.importBatch.update({ where: { id: batch.id }, data: result });

  revalidatePath("/", "layout");
  const parts = [`Added ${result.inserted} transaction${result.inserted === 1 ? "" : "s"}.`];
  if (result.skipped) parts.push(`${result.skipped} were already here.`);
  return { ok: [...parts, ...warnings].join(" ") };
}

export async function undoImport(batchId: string) {
  await assertUser();
  await db.transaction.deleteMany({ where: { importBatchId: batchId } });
  await db.importBatch.delete({ where: { id: batchId } });
  revalidatePath("/", "layout");
}

export async function runAkahuSync(): Promise<AccountFormState> {
  await assertUser();
  const r = await syncAkahu();
  revalidatePath("/", "layout");
  if (!r.ok) return { error: r.message ?? "Sync failed." };
  return { ok: `Synced ${r.accounts} account${r.accounts === 1 ? "" : "s"}, ${r.inserted} new transaction${r.inserted === 1 ? "" : "s"}.` };
}
