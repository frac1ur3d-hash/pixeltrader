// Server-side bot runner. The ONLY place a running strategy trades.
// Invoked by the cron endpoint (Vercel Cron / GitHub Actions). Reads
// running strategies from Turso, claims each one atomically so two
// overlapping invocations can't double-trade, then evaluates:
//
//   1. Risk controls FIRST (stop-loss, take-profit, drawdown kill-switch)
//   2. Strategy signal (DCA schedule, Grid bounds, RSI, EMA)
//   3. Safety/averaging ladder for DCA
//
// All trades go through the same paper-trade rules as manual trades:
// live price, cash check, holdings check. No mock prices, ever.

import { dbAll, dbGet, dbRun } from "./db";
import { getCoinQuotes, getCandles } from "./exchanges";
import { decideSignal, type StrategyConfig } from "./backtest";

export interface BotState {
  entryPrice?: number;
  safetyUsed?: number;
  lastActionAt?: string;
  peakEquity?: number;
  lastMessage?: string;
}

interface RunningStrategy {
  id: string;
  user_id: number;
  config: string;
  state: string;
  account_id: number | null;
  last_tick_at: string | null;
}

async function logLine(strategyId: string, userId: number, message: string) {
  await dbRun("INSERT INTO bot_log(strategy_id, user_id, message) VALUES (?,?,?)", [strategyId, userId, message.slice(0, 500)]);
}

async function executePaperTrade(
  accountId: number,
  coinId: string,
  side: "buy" | "sell",
  amountUsd: number,
  price: number,
  symbol: string
): Promise<{ ok: boolean; error?: string }> {
  const acct = await dbGet<{ cash: number; ends_at: string | null }>("SELECT cash, ends_at FROM paper_accounts WHERE id=?", [accountId]);
  if (!acct) return { ok: false, error: "Paper account not found" };
  if (acct.ends_at && new Date(acct.ends_at) < new Date()) return { ok: false, error: "Challenge ended" };
  if (side === "buy" && amountUsd > acct.cash) return { ok: false, error: "Not enough paper cash" };
  if (side === "sell") {
    const held = await dbGet<{ q: number }>(
      "SELECT COALESCE(SUM(qty),0) AS q FROM paper_trades WHERE account_id=? AND coin_id=?",
      [accountId, coinId]
    );
    if (amountUsd / price > (held?.q ?? 0)) return { ok: false, error: "Not enough holdings" };
  }
  const qty = amountUsd / price;
  await dbRun("UPDATE paper_accounts SET cash = cash + ? WHERE id=?", [side === "buy" ? -amountUsd : amountUsd, accountId]);
  await dbRun(
    "INSERT INTO paper_trades(account_id, symbol, coin_id, side, amount_usd, qty, price_usd) VALUES (?,?,?,?,?,?,?)",
    [accountId, symbol, coinId, side, amountUsd, qty, price]
  );
  return { ok: true };
}

async function holdingsQty(accountId: number, coinId: string): Promise<number> {
  const row = await dbGet<{ q: number }>(
    "SELECT COALESCE(SUM(qty),0) AS q FROM paper_trades WHERE account_id=? AND coin_id=?",
    [accountId, coinId]
  );
  return row?.q ?? 0;
}

export async function runBotsOnce(): Promise<{ checked: number; traded: number }> {
  const strategies = await dbAll<RunningStrategy>(
    "SELECT id, user_id, config, state, account_id, last_tick_at FROM strategies WHERE running=1 AND account_id IS NOT NULL"
  );
  let checked = 0;
  let traded = 0;

  for (const row of strategies) {
    // Atomic claim: only one invocation proceeds if last_tick_at is
    // older than 60s (or NULL). rowsAffected tells us who won.
    const claim = await dbRun(
      "UPDATE strategies SET last_tick_at=datetime('now') WHERE id=? AND (last_tick_at IS NULL OR last_tick_at < datetime('now','-60 seconds'))",
      [row.id]
    );
    if (claim.rowsAffected === 0) continue;

    let cfg: StrategyConfig;
    let state: BotState;
    try {
      cfg = JSON.parse(row.config) as StrategyConfig;
      state = JSON.parse(row.state || "{}") as BotState;
    } catch {
      continue;
    }
    if (!cfg.coin || !cfg.type) continue;
    checked++;

    const quotes = await getCoinQuotes(cfg.coin).catch(() => null);
    if (!quotes) {
      await logLine(row.id, row.user_id, "⚠ Exchange feeds unavailable — holding position.");
      continue;
    }
    const symbol = quotes.symbol;
    const venueId = cfg.exchange.toLowerCase().replace(" ", "-");
    const quote = quotes.quotes.find((q) => q.id === venueId) ?? quotes.quotes[0];
    if (!quote) continue;
    const price = quote.price;

    const heldQty = await holdingsQty(row.account_id!, cfg.coin);
    const inPosition = heldQty > 0;
    const entry = state.entryPrice ?? price;
    const movePct = inPosition ? ((price - entry) / entry) * 100 : 0;

    // 1. RISK CONTROLS FIRST — before any signal.
    if (inPosition) {
      const stopPct = Number(cfg.risk.stopLossPct || 0);
      const tpPct = Number(cfg.risk.takeProfitPct || 0);
      if (stopPct > 0 && movePct <= -stopPct) {
        const r = await executePaperTrade(row.account_id!, cfg.coin, "sell", heldQty * price, price, symbol);
        if (r.ok) {
          traded++;
          await logLine(row.id, row.user_id, `🛑 STOP-LOSS ${movePct.toFixed(2)}% (limit -${stopPct}%) — sold all ${symbol} @ $${price.toLocaleString()}`);
          state = { ...state, entryPrice: undefined, safetyUsed: 0, lastActionAt: new Date().toISOString() };
        } else {
          await logLine(row.id, row.user_id, `⚠ Stop-loss sell rejected: ${r.error}`);
        }
        await persistState(row, state);
        continue;
      }
      if (tpPct > 0 && movePct >= tpPct) {
        const r = await executePaperTrade(row.account_id!, cfg.coin, "sell", heldQty * price, price, symbol);
        if (r.ok) {
          traded++;
          await logLine(row.id, row.user_id, `✅ TAKE-PROFIT ${movePct.toFixed(2)}% (limit +${tpPct}%) — sold all ${symbol} @ $${price.toLocaleString()}`);
          state = { ...state, entryPrice: undefined, safetyUsed: 0, lastActionAt: new Date().toISOString() };
        } else {
          await logLine(row.id, row.user_id, `⚠ Take-profit sell rejected: ${r.error}`);
        }
        await persistState(row, state);
        continue;
      }

      // Drawdown kill-switch: stop the strategy entirely if equity
      // falls maxDrawdownPct below its recorded peak.
      const equity = (await dbGet<{ cash: number }>("SELECT cash FROM paper_accounts WHERE id=?", [row.account_id!]))?.cash ?? 0;
      const equityWithPosition = equity + heldQty * price;
      const peak = Math.max(state.peakEquity ?? equityWithPosition, equityWithPosition);
      const ddPct = peak > 0 ? ((peak - equityWithPosition) / peak) * 100 : 0;
      state.peakEquity = peak;
      if (Number(cfg.risk.maxDrawdownPct || 0) > 0 && ddPct >= Number(cfg.risk.maxDrawdownPct)) {
        await dbRun("UPDATE strategies SET running=0, state=? WHERE id=?", [JSON.stringify(state), row.id]);
        await logLine(row.id, row.user_id, `■ KILL-SWITCH: drawdown ${ddPct.toFixed(2)}% ≥ ${cfg.risk.maxDrawdownPct}% limit — strategy stopped.`);
        continue;
      }
    }

    // 2. STRATEGY SIGNAL.
    let signal: "BUY" | "SELL" | "HOLD" = "HOLD";
    if (cfg.type === "DCA") {
      // Schedule: buy every intervalCandles hours, once per interval.
      // Track the last action time; re-enter only after the interval.
      const intervalMs = Math.max(1, Number(cfg.params.intervalCandles ?? 24)) * 3600_000;
      const last = state.lastActionAt ? new Date(state.lastActionAt).getTime() : 0;
      signal = Date.now() - last >= intervalMs ? "BUY" : "HOLD";
    } else if (cfg.type === "RSI" || cfg.type === "EMA") {
      const candles = await getCandles(cfg.coin, 3600, 40).catch(() => []);
      const closes = candles.map((c) => c.c);
      signal = closes.length >= 5 ? decideSignal(cfg, closes, price) : "HOLD";
    } else {
      signal = decideSignal(cfg, [price], price);
    }

    if (signal === "HOLD") {
      await logLine(row.id, row.user_id, `● ${cfg.type} → HOLD @ $${price.toLocaleString()} ${symbol} (${quote.exchange})${inPosition ? " — holding position" : ""}`);
      await persistState(row, state);
      continue;
    }

    const tradeAmount = Math.min(
      Number(cfg.params.amount ?? 100),
      ((await dbGet<{ cash: number }>("SELECT cash FROM paper_accounts WHERE id=?", [row.account_id!]))?.cash ?? 0) *
        (Number(cfg.risk.positionSizePct || 20) / 100)
    );
    if (tradeAmount <= 0) {
      await logLine(row.id, row.user_id, `⚠ ${signal} skipped — no paper cash within position-size limit.`);
      continue;
    }

    if (signal === "BUY" && !inPosition) {
      const r = await executePaperTrade(row.account_id!, cfg.coin, "buy", tradeAmount, price, symbol);
      if (r.ok) {
        traded++;
        state = { entryPrice: price, safetyUsed: 0, lastActionAt: new Date().toISOString(), peakEquity: state.peakEquity };
        await logLine(row.id, row.user_id, `🟢 BUY $${tradeAmount.toFixed(0)} ${symbol} @ $${price.toLocaleString()} — ${cfg.type} signal`);
      } else {
        await logLine(row.id, row.user_id, `⚠ BUY rejected: ${r.error}`);
      }
    } else if (signal === "SELL" && inPosition) {
      const r = await executePaperTrade(row.account_id!, cfg.coin, "sell", heldQty * price, price, symbol);
      if (r.ok) {
        traded++;
        state = { ...state, entryPrice: undefined, safetyUsed: 0, lastActionAt: new Date().toISOString() };
        await logLine(row.id, row.user_id, `🔴 SELL all ${symbol} @ $${price.toLocaleString()} — ${cfg.type} signal`);
      } else {
        await logLine(row.id, row.user_id, `⚠ SELL rejected: ${r.error}`);
      }
    } else if (signal === "BUY" && inPosition && cfg.safety && (state.safetyUsed ?? 0) < cfg.safety.count) {
      // Safety/averaging ladder: only when price fell below the step
      // distance from entry. One rung per tick, never two.
      const rungDistance = cfg.safety.stepPct * Math.pow(cfg.safety.stepMultiplier, state.safetyUsed ?? 0);
      if (movePct <= -rungDistance) {
        const rungAmount = tradeAmount * Math.pow(cfg.safety.amountMultiplier, state.safetyUsed ?? 0);
        const r = await executePaperTrade(row.account_id!, cfg.coin, "buy", rungAmount, price, symbol);
        if (r.ok) {
          traded++;
          state = { ...state, safetyUsed: (state.safetyUsed ?? 0) + 1, lastActionAt: new Date().toISOString() };
          await logLine(row.id, row.user_id, `🟢 SAFETY #${state.safetyUsed} $${rungAmount.toFixed(0)} ${symbol} @ $${price.toLocaleString()} (average down)`);
        }
      } else {
        await logLine(row.id, row.user_id, `● ${cfg.type} → HOLD in position @ $${price.toLocaleString()} ${symbol} — safety rung ${(state.safetyUsed ?? 0) + 1} needs -${rungDistance.toFixed(2)}% (now ${movePct.toFixed(2)}%)`);
      }
    } else if (signal === "BUY" && inPosition) {
      await logLine(row.id, row.user_id, `● ${cfg.type} → HOLD in position @ $${price.toLocaleString()} ${symbol} — already holding, safety ladder exhausted`);
    }
    await persistState(row, state);
  }

  return { checked, traded };
}

async function persistState(row: RunningStrategy, state: BotState) {
  await dbRun("UPDATE strategies SET state=?, updated_at=datetime('now') WHERE id=?", [JSON.stringify(state), row.id]);
}
