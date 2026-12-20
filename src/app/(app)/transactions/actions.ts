"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { assertUser } from "@/lib/session";
import { parseDayKey } from "@/lib/dates";
import { parseMoney } from "@/lib/utils";
import { matchRule, squash } from "@/lib/categorise";

function refresh() {
  revalidatePath("/", "layout");
}

/**
 * No page refresh here: in the "Not sorted" view the row would vanish before
 * you could tick "Always use this". Totals update on the next visit.
 */
export async function setCategory(transactionId: string, categoryId: string | null) {
  await assertUser();
  await db.transaction.update({ where: { id: transactionId }, data: { categoryId: categoryId || null } });
}

/** Save "<pattern> → category" and sort every other unsorted match. */
export async function rememberCategory(pattern: string, categoryId: string): Promise<{ sorted: number }> {
  await assertUser();
  const clean = pattern.trim().toLowerCase();
  if (squash(clean).length < 2) return { sorted: 0 };
  await db.rule.upsert({ where: { pattern: clean }, create: { pattern: clean, categoryId }, update: { categoryId } });

  const rules = await db.rule.findMany({ select: { pattern: true, categoryId: true } });
  const unsorted = await db.transaction.findMany({ where: { categoryId: null }, select: { id: true, description: true } });
  const ids = unsorted.filter((t) => matchRule(t.description, rules)?.categoryId === categoryId).map((t) => t.id);
  if (ids.length) await db.transaction.updateMany({ where: { id: { in: ids } }, data: { categoryId } });
  // The page refreshes itself once you've seen the result
  return { sorted: ids.length };
}

export type FormState = { error?: string } | undefined;

function readForm(formData: FormData) {
  const date = parseDayKey(String(formData.get("date") ?? ""));
  const description = String(formData.get("description") ?? "").trim();
  const raw = parseMoney(formData.get("amount"));
  const direction = String(formData.get("direction") ?? "out");
  const accountId = String(formData.get("accountId") ?? "");
  const categoryId = String(formData.get("categoryId") ?? "") || null;
  const note = String(formData.get("note") ?? "").trim() || null;

  if (!date) return { error: "Pick a date." } as const;
  if (!description) return { error: "Add a description." } as const;
  if (raw == null || raw === 0) return { error: "Enter an amount." } as const;
  if (!accountId) return { error: "Pick an account." } as const;
  const amount = Math.abs(raw) * (direction === "in" ? 1 : -1);
  return { data: { date, description, amount, accountId, categoryId, note } } as const;
}

export async function createTransaction(_prev: FormState, formData: FormData): Promise<FormState> {
  await assertUser();
  const parsed = readForm(formData);
  if ("error" in parsed) return { error: parsed.error };
  let { categoryId } = parsed.data;
  if (!categoryId) {
    const rules = await db.rule.findMany({ select: { pattern: true, categoryId: true } });
    categoryId = matchRule(parsed.data.description, rules)?.categoryId ?? null;
  }
  await db.transaction.create({ data: { ...parsed.data, categoryId, source: "manual" } });
  refresh();
  redirect("/transactions");
}

export async function updateTransaction(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await assertUser();
  const existing = await db.transaction.findUnique({ where: { id } });
  if (!existing) return { error: "This transaction no longer exists." };
  const parsed = readForm(formData);
  if ("error" in parsed) return { error: parsed.error };

  // Bank lines keep their date, amount and account so they stay matched to the bank.
  const data =
    existing.source === "manual"
      ? parsed.data
      : { description: parsed.data.description, categoryId: parsed.data.categoryId, note: parsed.data.note };
  await db.transaction.update({ where: { id }, data });
  refresh();
  redirect("/transactions");
}

export async function deleteTransaction(id: string) {
  await assertUser();
  await db.transaction.delete({ where: { id } });
  refresh();
  redirect("/transactions");
}
