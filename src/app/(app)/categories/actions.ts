"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertUser } from "@/lib/session";
import { parseMoney } from "@/lib/utils";
import { applyRulesToUnsorted } from "@/lib/ingest";

export type CatState = { error?: string; ok?: string } | undefined;
const KINDS = ["income", "expense", "transfer"];

export async function saveCategory(id: string | null, _prev: CatState, formData: FormData): Promise<CatState> {
  await assertUser();
  const name = String(formData.get("name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "expense");
  const color = /^#[0-9a-f]{6}$/i.test(String(formData.get("color"))) ? String(formData.get("color")) : "#64748b";
  const budget = parseMoney(formData.get("monthlyBudget"));
  if (!name) return { error: "Name it." };
  if (!KINDS.includes(kind)) return { error: "Pick a type." };
  const clash = await db.category.findFirst({ where: { name, NOT: id ? { id } : undefined } });
  if (clash) return { error: "There’s already a category with that name." };

  const data = { name, kind, color, monthlyBudget: budget && budget > 0 ? budget : null };
  if (id) await db.category.update({ where: { id }, data });
  else await db.category.create({ data: { ...data, sortOrder: await db.category.count() } });
  revalidatePath("/", "layout");
  return { ok: id ? "Saved." : `Added ${name}.` };
}

export async function deleteCategory(id: string) {
  await assertUser();
  // Its transactions become "Not sorted"
  await db.category.delete({ where: { id } });
  revalidatePath("/", "layout");
}

export async function addRule(_prev: CatState, formData: FormData): Promise<CatState> {
  await assertUser();
  const pattern = String(formData.get("pattern") ?? "").trim().toLowerCase();
  const categoryId = String(formData.get("categoryId") ?? "");
  if (pattern.replace(/[^a-z0-9]/g, "").length < 2) return { error: "Type at least two letters." };
  if (!categoryId) return { error: "Pick a category." };
  await db.rule.upsert({ where: { pattern }, create: { pattern, categoryId }, update: { categoryId } });
  const sorted = await applyRulesToUnsorted();
  revalidatePath("/", "layout");
  return { ok: sorted ? `Saved. Sorted ${sorted} transaction${sorted === 1 ? "" : "s"}.` : "Saved." };
}

export async function deleteRule(id: string) {
  await assertUser();
  await db.rule.delete({ where: { id } });
  revalidatePath("/categories");
}
