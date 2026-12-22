"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { assertUser } from "@/lib/session";
import { parseDayKey, today } from "@/lib/dates";
import { parseMoney } from "@/lib/utils";

export type FundFormState = { error?: string; ok?: string } | undefined;

const KINDS = ["emergency", "travel", "savings", "other"];

function readFund(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "savings");
  const target = parseMoney(formData.get("target"));
  const monthlyContribution = parseMoney(formData.get("monthlyContribution"));
  const dateRaw = String(formData.get("targetDate") ?? "").trim();
  const targetDate = dateRaw ? parseDayKey(dateRaw) : null;
  const accountId = String(formData.get("accountId") ?? "") || null;
  const color = /^#[0-9a-f]{6}$/i.test(String(formData.get("color"))) ? String(formData.get("color")) : "#5b9bdb";

  if (!name) return { error: "Give the fund a name." } as const;
  if (!KINDS.includes(kind)) return { error: "Pick a type." } as const;
  if (target != null && target < 0) return { error: "The target can’t be negative." } as const;
  if (dateRaw && !targetDate) return { error: "That target date isn’t valid." } as const;
  return {
    data: {
      name,
      kind,
      target: target || null,
      monthlyContribution: monthlyContribution || null,
      targetDate,
      accountId,
      color,
    },
  } as const;
}

export async function createFund(_prev: FundFormState, formData: FormData): Promise<FundFormState> {
  await assertUser();
  const parsed = readFund(formData);
  if ("error" in parsed) return { error: parsed.error };
  const count = await db.fund.count();
  const fund = await db.fund.create({ data: { ...parsed.data, sortOrder: count } });
  const opening = parseMoney(formData.get("opening"));
  if (opening && !fund.accountId) {
    await db.fundMovement.create({ data: { fundId: fund.id, date: today(), amount: opening, note: "Starting amount" } });
  }
  revalidatePath("/", "layout");
  redirect("/funds");
}

export async function updateFund(id: string, _prev: FundFormState, formData: FormData): Promise<FundFormState> {
  await assertUser();
  const parsed = readFund(formData);
  if ("error" in parsed) return { error: parsed.error };
  await db.fund.update({ where: { id }, data: parsed.data });
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

export async function archiveFund(id: string) {
  await assertUser();
  await db.fund.update({ where: { id }, data: { archived: true } });
  revalidatePath("/", "layout");
  redirect("/funds");
}

export async function addMovement(fundId: string, _prev: FundFormState, formData: FormData): Promise<FundFormState> {
  await assertUser();
  const amount = parseMoney(formData.get("amount"));
  const direction = String(formData.get("direction") ?? "in");
  const note = String(formData.get("note") ?? "").trim() || null;
  const dateRaw = String(formData.get("date") ?? "").trim();
  const date = dateRaw ? parseDayKey(dateRaw) : today();
  if (!amount || amount <= 0) return { error: "Enter an amount." };
  if (!date) return { error: "That date isn’t valid." };

  await db.fundMovement.create({
    data: { fundId, date, amount: direction === "out" ? -amount : amount, note },
  });
  revalidatePath("/", "layout");
  return { ok: direction === "out" ? "Taken out." : "Added." };
}

export async function deleteMovement(id: string) {
  await assertUser();
  await db.fundMovement.delete({ where: { id } });
  revalidatePath("/", "layout");
}
