import { NextResponse } from "next/server";
import { dbAll } from "@/lib/db";
import { getTopCoins } from "@/lib/markets";

export const dynamic = "force-dynamic";

// Leaderboard: equity = cash + holdings valued at live prices.
// Ranked by % return on starting balance. Only timed challenges count —
// infinite accounts are sandboxes, not competitions.
export async function GET(req: Request) {
  const scope = new URL(req.url).searchParams.get("scope") === "us" ? "us" : "global";
  const coins = await getTopCoins(10);
  const price = new Map(coins.map((c) => [c.id, c.current_price]));
  const accounts = await dbAll<{ id: number; user_id: number; name: string; start_balance: number; cash: number; mode: string; created_at: string; email: string }>(
    "SELECT a.*, u.name, u.email FROM paper_accounts a JOIN users u ON u.id=a.user_id WHERE a.mode != 'infinite' AND a.scope=? ORDER BY a.created_at DESC LIMIT 50", [scope]
  );
  const rows = await Promise.all(accounts.map(async (a) => {
    const trades = await dbAll<{ coin_id: string; q: number }>("SELECT coin_id, SUM(qty) AS q FROM paper_trades WHERE account_id=? GROUP BY coin_id", [a.id]);
    const holdings = trades.reduce((s, t) => s + (price.get(t.coin_id) ?? 0) * t.q, 0);
    const equity = a.cash + holdings;
    return {
      id: a.id, user: a.name || a.email.split("@")[0], mode: a.mode,
      start_balance: a.start_balance, equity: Math.round(equity * 100) / 100,
      return_pct: a.start_balance ? ((equity - a.start_balance) / a.start_balance) * 100 : 0,
    };
  })).then((r) => r.sort((x, y) => y.return_pct - x.return_pct));
  return NextResponse.json({ scope, rows });
}
