"use server";

import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { assertUser } from "@/lib/session";

export type PwState = { error?: string; ok?: string } | undefined;

export async function changePassword(_prev: PwState, formData: FormData): Promise<PwState> {
  const user = await assertUser();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  if (next.length < 8) return { error: "Use at least 8 characters." };
  const record = await db.user.findUnique({ where: { id: user.userId } });
  if (!record || !(await bcrypt.compare(current, record.passwordHash))) {
    return { error: "Your current password isn’t right." };
  }
  await db.user.update({ where: { id: record.id }, data: { passwordHash: await bcrypt.hash(next, 10) } });
  return { ok: "Password changed." };
}
