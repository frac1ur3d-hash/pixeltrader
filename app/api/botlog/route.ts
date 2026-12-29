import { NextResponse } from "next/server";
import { dbAll, dbRun } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id." }, { status: 400 });
  const rows = await dbAll<{ message: string; created_at: string }>(
    "SELECT message, created_at FROM bot_log WHERE strategy_id=? AND user_id=? ORDER BY id DESC LIMIT 30",
    [id, user.id]
  );
  return NextResponse.json({ log: rows.reverse() });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { strategyId, message } = await req.json().catch(() => ({}));
  if (!strategyId || !message) return NextResponse.json({ error: "Missing strategyId/message." }, { status: 400 });
  await dbRun("INSERT INTO bot_log(strategy_id, user_id, message) VALUES (?,?,?)", [strategyId, user.id, String(message).slice(0, 500)]);
  return NextResponse.json({ ok: true });
}
