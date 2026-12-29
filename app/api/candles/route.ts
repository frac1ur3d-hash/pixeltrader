import { NextResponse } from "next/server";
import { getCandles } from "@/lib/exchanges";

export const dynamic = "force-dynamic";

// Real OHLC history for indicator strategies (RSI / EMA). Fetched from
// Coinbase on demand — never cached mock data.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const coin = url.searchParams.get("coin") ?? "bitcoin";
  const granularity = Number(url.searchParams.get("granularity") ?? 3600);
  const limit = Math.min(500, Math.max(10, Number(url.searchParams.get("limit") ?? 40)));
  const candles = await getCandles(coin, granularity, limit);
  if (!candles.length) return NextResponse.json({ error: "No candle history available." }, { status: 503 });
  return NextResponse.json({ coin, candles });
}
