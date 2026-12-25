import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { dayKey } from "@/lib/dates";

const cell = (v: string | number | null | undefined) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET() {
  const session = await auth();
  if (!session?.user?.userId) return new Response("Not signed in", { status: 401 });

  const rows = await db.transaction.findMany({
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    include: { account: { select: { name: true } }, category: { select: { name: true } } },
  });
  const lines = [
    "Date,Account,Description,Category,Amount,Note",
    ...rows.map((t) =>
      [dayKey(t.date), t.account.name, t.description, t.category?.name ?? "", t.amount.toFixed(2), t.note ?? ""]
        .map(cell)
        .join(",")
    ),
  ];
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="transactions-${dayKey(new Date())}.csv"`,
    },
  });
}
