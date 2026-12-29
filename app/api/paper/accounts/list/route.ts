import { NextResponse } from "next/server";
import { dbAll } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getTopCoins } from "@/lib/markets";

export const dynamic = "force-dynamic";

// All accounts for the signed-in user, each with holdings valued at live
// CoinGecko prices and its recent trade history. The Paper page renders
// these so the holdings list survives refreshes and navigation.
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const coins = await getTopCoins(10);
  const price = new Map(coins.map((c) => [c.id, c.current_price]));

  const accounts = await dbAll<{
    id: number; name: string; start_balance: number; cash: number;
    mode: string; scope: string; ends_at: string | null; status: string; created_at: string;
  }>("SELECT * FROM paper_accounts WHERE user_id=? ORDER BY created_at DESC", [user.id]);

  const enriched = await Promise.all(accounts.map(async (a) => {
    const holdings = await dbAll<{ coin_id: string; q: number }>(
      "SELECT coin_id, SUM(qty) AS q FROM paper_trades WHERE account_id=? GROUP BY coin_id HAVING q > 0.000001",
      [a.id]
    );
    const trades = await dbAll<{
      id: number; symbol: string; coin_id: string; side: string;
      amount_usd: number; qty: number; price_usd: number; created_at: string;
    }>("SELECT * FROM paper_trades WHERE account_id=? ORDER BY id DESC LIMIT 20", [a.id]);
    const valued = holdings.map((h) => ({
      coin_id: h.coin_id,
      qty: h.q,
      price: price.get(h.coin_id) ?? 0,
      value: (price.get(h.coin_id) ?? 0) * h.q,
    }));
    const equity = a.cash + valued.reduce((s, h) => s + h.value, 0);
    return {
      ...a,
      holdings: valued,
      trades,
      equity: Math.round(equity * 100) / 100,
      return_pct: a.start_balance ? ((equity - a.start_balance) / a.start_balance) * 100 : 0,
    };
  }));
  return NextResponse.json({ accounts: enriched });
}
