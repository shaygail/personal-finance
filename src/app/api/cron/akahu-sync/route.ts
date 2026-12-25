import { NextResponse } from "next/server";
import { syncAkahu } from "@/lib/akahu/sync";

/** Call on a schedule (e.g. Railway cron) with "Authorization: Bearer $CRON_SECRET". */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await syncAkahu();
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}
