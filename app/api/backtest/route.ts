import { NextResponse } from "next/server";
import { getCandles } from "@/lib/exchanges";
import { runBacktest, type StrategyConfig } from "@/lib/backtest";

export const dynamic = "force-dynamic";

// Backtest a strategy against real Coinbase OHLC history. The client sends
// the strategy config; the server fetches candles and runs the same
// engine the live bot uses, so results are honest about what the rules
// would have done — not a mock.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const cfg = body.strategy as StrategyConfig | undefined;
  if (!cfg || !cfg.type || !cfg.coin) {
    return NextResponse.json({ error: "Missing strategy config." }, { status: 400 });
  }
  const granularity = Number(body.granularity ?? 3600);
  const limit = Math.min(500, Math.max(24, Number(body.limit ?? 168)));
  const candles = await getCandles(cfg.coin, granularity, limit);
  if (candles.length < 10) {
    return NextResponse.json({ error: "Not enough candle history from the exchange right now." }, { status: 503 });
  }
  const result = runBacktest(cfg, candles, Number(body.startCash ?? 10_000));
  return NextResponse.json({
    result,
    source: "Coinbase Exchange OHLC",
    granularity,
    candles: candles.length,
    firstCandle: new Date(candles[0].t * 1000).toISOString(),
    lastCandle: new Date(candles[candles.length - 1].t * 1000).toISOString(),
  });
}
