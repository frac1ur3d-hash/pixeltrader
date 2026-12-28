import { NextResponse } from "next/server";
import { dbGet, dbRun } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getTopCoins } from "@/lib/markets";

export const dynamic = "force-dynamic";

// Buy/sell with PAPER money only. Prices come from the live CoinGecko feed at
// trade time — never a cached/mock price. Insufficient funds / unknown coins
// are rejected, exactly like a real venue would.
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { accountId, coinId, side, amountUsd } = await req.json().catch(() => ({}));
  const acct = await dbGet<{ id: number; cash: number; start_balance: number; mode: string; ends_at: string | null; status: string }>(
    "SELECT * FROM paper_accounts WHERE id=? AND user_id=?", [accountId, user.id]
  );
  if (!acct) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  if (acct.ends_at && new Date(acct.ends_at) < new Date())
    return NextResponse.json({ error: "This challenge has ended." }, { status: 410 });
  const amount = Number(amountUsd);
  if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Enter an amount in USD." }, { status: 400 });

  const coins = await getTopCoins(10);
  const coin = coins.find((c) => c.id === coinId);
  if (!coin) return NextResponse.json({ error: "Coin not in the top 10." }, { status: 400 });
  if (side === "buy" && amount > acct.cash) return NextResponse.json({ error: "Not enough paper cash." }, { status: 400 });
  if (side === "sell") {
    const held = await dbGet<{ q: number }>("SELECT COALESCE(SUM(qty),0) AS q FROM paper_trades WHERE account_id=? AND coin_id=?", [acct.id, coinId]);
    if (amount / coin.current_price > (held?.q ?? 0)) return NextResponse.json({ error: "You don't hold that much." }, { status: 400 });
  }
  const qty = amount / coin.current_price;
  const signed = side === "buy" ? -amount : amount;
  await dbRun("UPDATE paper_accounts SET cash = cash + ? WHERE id=?", [signed, acct.id]);
  await dbRun("INSERT INTO paper_trades(account_id, symbol, coin_id, side, amount_usd, qty, price_usd) VALUES (?,?,?,?,?,?,?)", [acct.id, coin.symbol, coinId, side, amount, qty, coin.current_price]);
  return NextResponse.json({ ok: true, price: coin.current_price, qty });
}
