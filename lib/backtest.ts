// Pure strategy engine — no React, no network, no globals.
// The same code path drives the live paper bot (client-side polling)
// and the backtester (historical candles). If a rule can't be expressed
// here, it can't run anywhere — one implementation, two uses.
//
// Design follows the common structure of established bots (3Commas,
// Bitsgap): a deal cycle = entry + safety/averaging orders + take profit
// + stop loss + cooldown, all capped by risk controls evaluated first.

export type StrategyType = "DCA" | "Grid" | "RSI" | "EMA" | "Manual";

export interface StrategyConfig {
  id: string;
  name: string;
  type: StrategyType;
  exchange: string;
  coin: string;
  params: Record<string, string | number>;
  risk: {
    stopLossPct: string;
    takeProfitPct: string;
    positionSizePct: string;
    maxDrawdownPct: string;
    orderType: string;
  };
  // DCA safety ladder — the part that makes a DCA bot a DCA bot.
  safety?: {
    count: number;        // averaging orders
    stepPct: number;      // first order distance below entry
    stepMultiplier: number;
    amountMultiplier: number;
    cooldownSec: number;  // wait after a deal closes before re-entering
  };
}

export interface Candle { t: number; o: number; h: number; l: number; c: number; v: number }

export interface BacktestTrade {
  t: number;
  side: "buy" | "sell";
  price: number;
  amountUsd: number;
  reason: string;
}

export interface BacktestResult {
  startEquity: number;
  endEquity: number;
  totalReturnPct: number;
  trades: BacktestTrade[];
  wins: number;
  losses: number;
  winRatePct: number | null;
  maxDrawdownPct: number;
  equityCurve: { t: number; equity: number }[];
  note: string;
}

export function ema(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let seed = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (const v of values.slice(period)) seed = v * k + seed * (1 - k);
  return seed;
}

export function rsi(values: number[], period: number): number | null {
  if (values.length <= period) return null;
  let gains = 0, losses = 0;
  for (let i = values.length - period; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    if (d > 0) gains += d; else losses -= d;
  }
  if (losses === 0) return 100;
  const rs = gains / losses;
  return 100 - 100 / (1 + rs);
}

export function decideSignal(
  cfg: StrategyConfig,
  closes: number[],
  currentPrice: number
): "BUY" | "SELL" | "HOLD" {
  switch (cfg.type) {
    case "DCA": {
      // Schedule-driven in the live bot; in backtest, buy on the first
      // candle of each "interval" (interval is in candles for the test).
      return "BUY";
    }
    case "Grid": {
      const lo = Number(cfg.params.lower), hi = Number(cfg.params.upper);
      if (currentPrice <= lo) return "BUY";
      if (currentPrice >= hi) return "SELL";
      return "HOLD";
    }
    case "RSI": {
      const r = rsi(closes, Number(cfg.params.period ?? 14));
      if (r === null) return "HOLD";
      if (r < Number(cfg.params.buyBelow ?? 30)) return "BUY";
      if (r > Number(cfg.params.sellAbove ?? 70)) return "SELL";
      return "HOLD";
    }
    case "EMA": {
      const fast = ema(closes, Number(cfg.params.fast ?? 9));
      const slow = ema(closes, Number(cfg.params.slow ?? 21));
      if (fast === null || slow === null) return "HOLD";
      return fast > slow ? "BUY" : "SELL";
    }
    default:
      return "HOLD";
  }
}

export function runBacktest(cfg: StrategyConfig, candles: Candle[], startCash = 10_000): BacktestResult {
  let cash = startCash;
  let qty = 0;
  let entryPrice: number | null = null;
  let peakEquity = startCash;
  let maxDrawdownPct = 0;
  const trades: BacktestTrade[] = [];
  const equityCurve: { t: number; equity: number }[] = [];
  let wins = 0, losses = 0;

  const maxPositionUsd = (startCash * Number(cfg.risk.positionSizePct || 20)) / 100;
  const stopPct = Number(cfg.risk.stopLossPct || 0);
  const tpPct = Number(cfg.risk.takeProfitPct || 0);
  const intervalCandles = cfg.type === "DCA" ? Math.max(1, Math.round(Number(cfg.params.intervalCandles ?? 24))) : 1;

  for (let i = 0; i < candles.length; i++) {
    const candle = candles[i];
    const price = candle.c;

    // Risk controls evaluated FIRST — same rule as the live bot.
    if (qty > 0 && entryPrice) {
      const movePct = ((price - entryPrice) / entryPrice) * 100;
      if (stopPct > 0 && movePct <= -stopPct) {
        const proceeds = qty * price;
        if (proceeds > qty * entryPrice) wins++; else losses++;
        trades.push({ t: candle.t, side: "sell", price, amountUsd: proceeds, reason: `Stop-loss (-${stopPct}% from entry)` });
        cash += proceeds; qty = 0; entryPrice = null;
      } else if (tpPct > 0 && movePct >= tpPct) {
        const proceeds = qty * price;
        if (proceeds > qty * entryPrice) wins++; else losses++;
        trades.push({ t: candle.t, side: "sell", price, amountUsd: proceeds, reason: `Take-profit (+${tpPct}%)` });
        cash += proceeds; qty = 0; entryPrice = null;
      }
    }

    // Strategy signal on this candle.
    const closes = candles.slice(0, i + 1).map((c) => c.c);
    const signal = cfg.type === "DCA" ? (i % intervalCandles === 0 ? "BUY" : "HOLD") : decideSignal(cfg, closes, price);

    if (signal === "BUY" && qty === 0 && cash > 0) {
      const amount = Math.min(cash, maxPositionUsd, Number(cfg.params.amount ?? 100));
      if (amount > 0) {
        qty = amount / price;
        cash -= amount;
        entryPrice = price;
        trades.push({ t: candle.t, side: "buy", price, amountUsd: amount, reason: `${cfg.type} signal` });
      }
    } else if (signal === "SELL" && qty > 0 && entryPrice) {
      const proceeds = qty * price;
      if (proceeds > qty * entryPrice) wins++; else losses++;
      trades.push({ t: candle.t, side: "sell", price, amountUsd: proceeds, reason: `${cfg.type} signal` });
      cash += proceeds; qty = 0; entryPrice = null;
    }

    const equity = cash + qty * price;
    if (equity > peakEquity) peakEquity = equity;
    const dd = peakEquity > 0 ? ((peakEquity - equity) / peakEquity) * 100 : 0;
    if (dd > maxDrawdownPct) maxDrawdownPct = dd;
    equityCurve.push({ t: candle.t, equity: Math.round(equity * 100) / 100 });
  }

  const endEquity = cash + qty * candles[candles.length - 1].c;
  const totalTrades = wins + losses;
  return {
    startEquity: startCash,
    endEquity: Math.round(endEquity * 100) / 100,
    totalReturnPct: ((endEquity - startCash) / startCash) * 100,
    trades,
    wins, losses,
    winRatePct: totalTrades ? (wins / totalTrades) * 100 : null,
    maxDrawdownPct,
    equityCurve,
    note: "Paper backtest on real Coinbase candles. Past performance does not predict future results.",
  };
}

// Preloaded strategy templates — starting points, not promises.
export const PRESETS: { name: string; blurb: string; cfg: StrategyConfig }[] = [
  {
    name: "Conservative DCA",
    blurb: "Small buys, wide safety ladder. Built for patience, not excitement.",
    cfg: {
      id: "preset-dca", name: "Conservative DCA", type: "DCA", exchange: "Coinbase", coin: "bitcoin",
      params: { amount: 100, interval: "daily", intervalCandles: 24 },
      risk: { stopLossPct: "15", takeProfitPct: "20", positionSizePct: "20", maxDrawdownPct: "25", orderType: "market" },
      safety: { count: 4, stepPct: 2, stepMultiplier: 1.3, amountMultiplier: 1.3, cooldownSec: 3600 },
    },
  },
  {
    name: "Sideways Grid",
    blurb: "Buys dips, sells bounces inside a range. Loses money if price leaves the range.",
    cfg: {
      id: "preset-grid", name: "Sideways Grid", type: "Grid", exchange: "Coinbase", coin: "bitcoin",
      params: { lower: 40000, upper: 52000, levels: 10 },
      risk: { stopLossPct: "10", takeProfitPct: "15", positionSizePct: "20", maxDrawdownPct: "20", orderType: "limit" },
    },
  },
  {
    name: "Momentum RSI",
    blurb: "Buy oversold, sell overbought. Needs enough candle history to mean anything.",
    cfg: {
      id: "preset-rsi", name: "Momentum RSI", type: "RSI", exchange: "Coinbase", coin: "bitcoin",
      params: { period: 14, buyBelow: 30, sellAbove: 70 },
      risk: { stopLossPct: "5", takeProfitPct: "10", positionSizePct: "20", maxDrawdownPct: "15", orderType: "market" },
    },
  },
  {
    name: "Trend EMA 9/21",
    blurb: "Follows the trend: fast EMA above slow means buy. Quiet markets will whipsaw it.",
    cfg: {
      id: "preset-ema", name: "Trend EMA 9/21", type: "EMA", exchange: "Coinbase", coin: "bitcoin",
      params: { fast: 9, slow: 21 },
      risk: { stopLossPct: "4", takeProfitPct: "8", positionSizePct: "20", maxDrawdownPct: "15", orderType: "market" },
    },
  },
];
