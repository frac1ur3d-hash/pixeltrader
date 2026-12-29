import { NextResponse } from "next/server";
import { dbAll, dbRun } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const rows = await dbAll<{ id: string; config: string; running: number; account_id: number | null; state: string; updated_at: string }>(
    "SELECT * FROM strategies WHERE user_id=? ORDER BY updated_at DESC", [user.id]
  );
  return NextResponse.json({
    strategies: rows.map((r) => {
      let parsedState: Record<string, unknown> = {};
      try { parsedState = JSON.parse(r.state || "{}") as Record<string, unknown>; } catch { /* corrupt state — start fresh */ }
      return { ...JSON.parse(r.config), id: r.id, running: !!r.running, account_id: r.account_id, updated_at: r.updated_at, ...parsedState };
    }),
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const cfg = body.strategy;
  if (!cfg?.id || !cfg.type || !cfg.coin) {
    return NextResponse.json({ error: "Missing strategy config." }, { status: 400 });
  }
  // Only config/running/account change here — `state` and `last_tick_at`
  // are owned by the server runner and must survive a client save.
  await dbRun(
    `INSERT INTO strategies(id, user_id, config, running, account_id, state, updated_at)
     VALUES (?, ?, ?, ?, ?, '{}', datetime('now'))
     ON CONFLICT(id) DO UPDATE SET config=excluded.config, running=excluded.running, account_id=excluded.account_id, updated_at=datetime('now')`,
    [cfg.id, user.id, JSON.stringify(cfg), body.running ? 1 : 0, body.accountId ?? null]
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id." }, { status: 400 });
  await dbRun("DELETE FROM strategies WHERE id=? AND user_id=?", [id, user.id]);
  await dbRun("DELETE FROM bot_log WHERE strategy_id=? AND user_id=?", [id, user.id]);
  return NextResponse.json({ ok: true });
}
