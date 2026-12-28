import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser, awardXp } from "@/lib/auth";
import { getTopCoins } from "@/lib/markets";

export const dynamic = "force-dynamic";

// Create a paper account. Starting amount is user-chosen (preset or custom).
// Entering a timed challenge (24h / 7d) puts you on the leaderboard;
// 'infinite' is a free-for-all sandbox.
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { name, startBalance, mode, scope } = await req.json().catch(() => ({}));
  const bal = Number(startBalance);
  if (!Number.isFinite(bal) || bal < 100 || bal > 1_000_000)
    return NextResponse.json({ error: "Starting balance must be $100 – $1,000,000." }, { status: 400 });
  const m = ["24h", "7d", "infinite"].includes(mode) ? mode : "infinite";
  const ends = m === "24h" ? new Date(Date.now() + 86400e3).toISOString()
    : m === "7d" ? new Date(Date.now() + 7 * 86400e3).toISOString() : null;
  const r = getDb()
    .prepare("INSERT INTO paper_accounts(user_id, name, start_balance, cash, mode, scope, ends_at) VALUES (?,?,?,?,?,?,?)")
    .run(user.id, name || `${m} challenge`, bal, bal, m, scope === "us" ? "us" : "global", ends);
  awardXp(user.id, 50, "first-account");
  return NextResponse.json({ id: r.lastInsertRowid, startBalance: bal, mode: m, ends_at: ends });
}
