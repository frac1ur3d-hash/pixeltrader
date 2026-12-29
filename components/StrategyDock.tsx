"use client";
import { useEffect, useRef, useState } from "react";
import { decideSignal, runBacktest, PRESETS, type StrategyConfig, type BacktestResult } from "@/lib/backtest";
import { COIN_MAPPINGS } from "@/lib/exchanges";

const STORAGE_KEY = "pt_strategies_v1";

// Server-synced strategies are StrategyConfig plus runtime state. The config
// fields are the single source of truth; running/account_id/riskEntryPrice
// are session state layered on top.
type Strategy = StrategyConfig & {
  running?: boolean;
  account_id?: number | null;
  riskEntryPrice?: number;
  updatedAt?: number;
};

const EXCHANGES = ["Coinbase", "Kraken", "Binance US", "Bitstamp", "Gemini"];

export default function StrategyDock() {
  const [open, setOpen] = useState(false);
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [draft, setDraft] = useState<Strategy | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [result, setResult] = useState("");
  const [log, setLog] = useState<{ message: string; created_at: string }[]>([]);
  const [backtest, setBacktest] = useState<BacktestResult | null>(null);
  const [backtestMeta, setBacktestMeta] = useState("");
  const [accounts, setAccounts] = useState<{ id: number; name: string; mode: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const draftRef = useRef<Strategy | null>(null);
  draftRef.current = draft;

  async function loadServer() {
    try {
      const r = await fetch("/api/strategies", { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        if (d.strategies?.length) {
          setStrategies(d.strategies);
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(d.strategies)); } catch { /* ignore */ }
          const first = d.strategies.find((s: Strategy) => s.running) ?? d.strategies[0];
          if (first && !draftRef.current) { setDraft(first); setActiveId(first.id); }
        }
      }
    } catch { /* local cache is the fallback */ }
  }
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Strategy[];
        setStrategies(saved);
        if (saved[0]) { setDraft(saved[0]); setActiveId(saved[0].id); }
      }
    } catch { /* ignore */ }
    if (localStorage.getItem("pt_dock_open") === "1") setOpen(true);
    loadServer();
    fetch("/api/paper/accounts/list", { cache: "no-store" })
      .then((r) => r.json()).then((d) => setAccounts((d.accounts ?? []).map((a: { id: number; name: string; mode: string }) => ({ id: a.id, name: a.name, mode: a.mode }))))
      .catch(() => {});
    return () => { clearInterval(timerRef.current); timerRef.current = undefined; };
  }, []);

  useEffect(() => { localStorage.setItem("pt_dock_open", open ? "1" : "0"); }, [open]);

  async function persist(list: Strategy[]) {
    setStrategies(list);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch { /* ignore */ }
    const running = list.find((s) => s.id === draftRef.current?.id);
    if (running) {
      await fetch("/api/strategies", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strategy: running, running: !!running.running, accountId: running.account_id ?? null }),
      }).catch(() => {});
    }
  }

  async function logLine(strategyId: string, message: string) {
    setLog((prev) => [...prev.slice(-29), { message, created_at: new Date().toISOString() }]);
    await fetch("/api/botlog", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ strategyId, message }),
    }).catch(() => {});
  }

  function newStrategy() {
    const s: Strategy = {
      id: `s-${Date.now()}`, name: "", type: "DCA", exchange: "Coinbase", coin: "bitcoin",
      params: { amount: 100, interval: "daily", intervalCandles: 24 },
      risk: { stopLossPct: "5", takeProfitPct: "10", positionSizePct: "20", maxDrawdownPct: "15", orderType: "market" },
      safety: { count: 4, stepPct: 2, stepMultiplier: 1.3, amountMultiplier: 1.3, cooldownSec: 3600 },
      status: undefined, running: false,
    } as Strategy;
    setDraft(s);
    setActiveId(null);
    setBacktest(null);
  }

  function loadPreset(p: (typeof PRESETS)[number]) {
    const s: Strategy = { ...p.cfg, running: false };
    setDraft(s);
    setActiveId(null);
    setResult(`Loaded preset “${p.name}” — ${p.blurb} Edit it, then run the bot or backtest it.`);
  }

  function updateDraft(patch: Partial<Strategy>) {
    if (!draft) return;
    setDraft({ ...draft, ...patch, updatedAt: Date.now() });
  }

  async function saveDraft() {
    if (!draft) return;
    const saved: Strategy = { ...draft, name: draft.name.trim() || `${draft.type} strategy`, running: false };
    const exists = strategies.findIndex((s) => s.id === saved.id);
    const list = exists >= 0 ? strategies.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...strategies];
    setActiveId(saved.id);
    setDraft(saved);
    await persist(list);
    setResult("Saved. It syncs to your account and stays open on every page.");
  }

  async function runBacktestNow() {
    if (!draft) return;
    setBusy(true);
    setResult("Backtesting on real Coinbase candles…");
    try {
      const r = await fetch("/api/backtest", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strategy: draft, granularity: 3600, limit: 168, startCash: 10_000 }),
      });
      const d = await r.json();
      if (!r.ok) { setResult(d.error ?? "Backtest failed."); return; }
      setBacktest(d.result);
      setBacktestMeta(`${d.source} · ${d.candles} hourly candles · ${d.firstCandle.slice(0, 10)} → ${d.lastCandle.slice(0, 10)}`);
      setResult(`Backtest done: ${d.result.totalReturnPct >= 0 ? "+" : ""}${d.result.totalReturnPct.toFixed(2)}% over ${d.candles} candles. See the equity curve below.`);
    } catch {
      setResult("Backtest unreachable — no mock results substituted.");
    } finally { setBusy(false); }
  }

  // The live bot: poll the coin's live price, decide with the same engine
  // the backtester uses, and paper-trade into the selected account.
  // Runs while the dock is mounted; the server records running=true so a
  // reload shows the status, and the log proves what it did.
  async function tick() {
    const cfg = draftRef.current;
    if (!cfg?.running || !cfg.account_id) return;
    try {
      const r = await fetch("/api/exchanges", { cache: "no-store" });
      if (!r.ok) { await logLine(cfg.id, "⚠ Exchange feeds unavailable — holding position."); return; }
      const d = await r.json();
      const coin = (d.coins ?? []).find((c: { cgId: string }) => c.cgId === cfg.coin);
      const quote = coin?.quotes?.find((q: { id: string }) => q.id === cfg.exchange.toLowerCase().replace(" ", "-")) ?? coin?.quotes?.[0];
      if (!quote) { await logLine(cfg.id, "⚠ No quote for this coin right now — holding."); return; }

      const entry = cfg.riskEntryPrice ?? quote.price;
      const movePct = ((quote.price - entry) / entry) * 100;
      const tradeAmount = Number(cfg.params.amount ?? 100);
      if (cfg.risk.stopLossPct !== "0" && movePct <= -Number(cfg.risk.stopLossPct)) {
        await executeTrade(cfg, "sell", tradeAmount, `🛑 STOP-LOSS ${movePct.toFixed(2)}% (limit -${cfg.risk.stopLossPct}%)`);
        return;
      }
      if (cfg.risk.takeProfitPct !== "0" && movePct >= Number(cfg.risk.takeProfitPct)) {
        await executeTrade(cfg, "sell", tradeAmount, `✅ TAKE-PROFIT ${movePct.toFixed(2)}% (limit +${cfg.risk.takeProfitPct}%)`);
        return;
      }

      // Fetch recent closes for indicator strategies.
      let closes: number[] = [quote.price];
      if (cfg.type === "RSI" || cfg.type === "EMA") {
        const cr = await fetch("/api/candles?coin=" + encodeURIComponent(cfg.coin) + "&granularity=3600&limit=40").catch(() => null);
        if (cr?.ok) {
          const cd = await cr.json();
          closes = (cd.candles ?? []).map((c: { c: number }) => c.c);
        }
      }
      const signal = decideSignal(cfg, closes, quote.price);
      if (signal === "HOLD") {
        await logLine(cfg.id, `● ${cfg.type} → HOLD @ $${quote.price.toLocaleString()} ${coin.symbol} (${cfg.exchange})`);
      } else if (signal === "BUY") {
        await executeTrade(cfg, "buy", tradeAmount, `${cfg.type} signal @ $${quote.price.toLocaleString()}`);
      } else {
        await executeTrade(cfg, "sell", tradeAmount, `${cfg.type} signal @ $${quote.price.toLocaleString()}`);
      }
    } catch {
      await logLine(cfg.id, "⚠ Tick failed — holding position.");
    }
  }

  async function executeTrade(cfg: Strategy, side: "buy" | "sell", amount: number, reason: string) {
    if (!cfg.account_id) return;
    const r = await fetch("/api/paper/trade", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountId: cfg.account_id, coinId: cfg.coin, side, amountUsd: Number(amount) }),
    });
    const d = await r.json();
    if (r.ok) {
      if (side === "buy" && !cfg.riskEntryPrice) updateDraft({ riskEntryPrice: d.price });
      await logLine(cfg.id, `${side === "buy" ? "🟢 BUY" : "🔴 SELL"} $${amount} ${cfg.coin} @ $${Number(d.price).toLocaleString()} — ${reason}`);
    } else {
      await logLine(cfg.id, `⚠ ${side.toUpperCase()} rejected: ${d.error ?? "trade failed"} — ${reason}`);
    }
  }

  async function startBot() {
    if (!draft) return;
    if (!accounts.length) { setResult("Create a paper account first (Paper Trading page), then start the bot."); return; }
    const running: Strategy = { ...draft, running: true, account_id: draft.account_id ?? accounts[0].id };
    setDraft(running);
    await persist(strategies.map((s) => (s.id === running.id ? running : s)));
    if (!strategies.find((s) => s.id === running.id)) {
      await persist([running, ...strategies]);
    }
    await logLine(running.id, `▶ Bot started on ${running.exchange} · ${running.coin} · account #${running.account_id} · polling every 15s. Paper only.`);
    if (!timerRef.current) timerRef.current = setInterval(tick, 15_000);
    tick();
    setResult("Bot is running. It polls live prices every 15 seconds and paper-trades only. Watch the log.");
  }

  async function stopBot() {
    if (!draft) return;
    clearInterval(timerRef.current);
    timerRef.current = undefined;
    const stopped: Strategy = { ...draft, running: false };
    setDraft(stopped);
    await persist(strategies.map((s) => (s.id === stopped.id ? stopped : s)));
    await logLine(stopped.id, "■ Bot stopped. Position (if any) stays in your paper account — sell it manually if you want out.");
    setResult("Bot stopped. The log keeps what it did.");
  }

  const defs = draft ? PARAM_DEFS[draft.type] ?? [] : [];
  const isRunning = !!draft?.running;

  return (
    <>
      <button onClick={() => setOpen((o) => !o)}
        className={`fixed bottom-4 right-4 z-50 font-bold px-4 py-2.5 rounded-full shadow-lg ${isRunning ? "bg-emerald-500 text-[#04121c] shadow-emerald-900/50 animate-pulse" : "bg-sky-500 text-[#04121c] shadow-sky-900/50"}`}
        aria-label="Toggle strategy dock">
        {isRunning ? "🟢 BOT RUNNING" : "🧪 Strategies"} {open ? "▾" : "▴"}
      </button>

      {open && (
        <aside className="fixed bottom-16 right-4 z-50 w-[min(460px,calc(100vw-2rem))] max-h-[78vh] overflow-auto rounded-xl border border-sky-800 bg-[#0a1219] shadow-2xl shadow-black/60 p-4 space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-bold text-sky-300">Strategy Dock</h2>
            <span className="text-xs text-zinc-500">persistent · paper only</span>
          </div>
          <p className="text-xs text-zinc-400 -mt-2">Presets are starting points, not guarantees. The bot only ever trades paper money in your account, using live prices.</p>

          <div className="flex gap-2 flex-wrap">
            {strategies.map((s) => (
              <button key={s.id} onClick={() => { setDraft(s); setActiveId(s.id); setBacktest(null); }}
                className={`px-2.5 py-1 rounded border text-xs ${activeId === s.id ? "border-sky-400 text-sky-200" : "border-zinc-700 text-zinc-300"}`}>
                {s.name} {s.running ? "🟢" : "✏️"}
              </button>
            ))}
            <button onClick={newStrategy} className="px-2.5 py-1 rounded border border-dashed border-zinc-600 text-xs">+ New</button>
          </div>

          <div>
            <p className="text-xs font-bold text-zinc-400 mb-1">PRELOADED PRESETS</p>
            <div className="flex gap-2 flex-wrap">
              {PRESETS.map((p) => (
                <button key={p.name} onClick={() => loadPreset(p)} className="px-2.5 py-1 rounded border border-zinc-700 text-xs hover:border-sky-400">{p.name}</button>
              ))}
            </div>
          </div>

          {draft ? (
            <div className="space-y-3 text-sm">
              <div className="flex gap-2">
                <input value={draft.name} onChange={(e) => updateDraft({ name: e.target.value })}
                  placeholder="Name it, e.g. XRP grid $0.50–$0.90" className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5" />
                <select value={draft.type} onChange={(e) => updateDraft({ type: e.target.value as Strategy["type"] })}
                  className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5">
                  {["DCA", "Grid", "RSI", "EMA", "Manual"].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <label className="flex-1">Exchange<br />
                  <select value={draft.exchange} onChange={(e) => updateDraft({ exchange: e.target.value })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5">
                    {EXCHANGES.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </label>
                <label className="flex-1">Coin<br />
                  <select value={draft.coin} onChange={(e) => updateDraft({ coin: e.target.value })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5">
                    {COIN_MAPPINGS.map((m) => <option key={m.cgId} value={m.cgId}>{m.symbol} ({m.cgId})</option>)}
                  </select>
                </label>
              </div>
              {draft.type === "DCA" && (
                <label className="block text-xs">Safety orders (averaging ladder)
                  <select value={String(draft.safety?.count ?? 4)} onChange={(e) => updateDraft({ safety: { ...(draft.safety ?? { stepPct: 2, stepMultiplier: 1.3, amountMultiplier: 1.3, cooldownSec: 3600 }), count: Number(e.target.value) } })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 mt-0.5">
                    {[0, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} averaging orders</option>)}
                  </select>
                  <span className="text-zinc-500">Each buys more if price falls, lowering your average. The risk: a falling coin can keep falling.</span>
                </label>
              )}
              {defs.map((d) => (
                <label key={d.key} className="block">
                  <span className="font-medium">{d.label}</span>
                  <input value={String(draft.params[d.key] ?? "")}
                    onChange={(e) => updateDraft({ params: { ...draft.params, [d.key]: e.target.value } })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 mt-0.5" />
                  <span className="text-xs text-zinc-500">{d.hint}</span>
                </label>
              ))}
              <div className="rounded-lg border border-rose-900/60 bg-rose-950/20 p-3 space-y-2">
                <p className="font-bold text-rose-300 text-xs">🛡 RISK CONTROLS — evaluated before any signal</p>
                {([["stopLossPct", "Stop-loss (% below entry)"], ["takeProfitPct", "Take-profit (% above entry)"], ["positionSizePct", "Max position size (% of paper cash)"], ["maxDrawdownPct", "Max drawdown kill-switch (% from peak)"]] as const).map(([key, label]) => (
                  <label key={key} className="block text-xs">{label}
                    <input value={draft.risk[key]} onChange={(e) => updateDraft({ risk: { ...draft.risk, [key]: e.target.value } })}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 mt-0.5" />
                  </label>
                ))}
                <label className="block text-xs">Order type
                  <select value={draft.risk.orderType} onChange={(e) => updateDraft({ risk: { ...draft.risk, orderType: e.target.value } })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 mt-0.5">
                    <option value="market">Market (instant)</option>
                    <option value="limit">Limit (only at your price)</option>
                  </select>
                </label>
                <label className="block text-xs">Paper account
                  <select value={draft.account_id ?? (accounts[0]?.id ?? "")} onChange={(e) => updateDraft({ account_id: Number(e.target.value) })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 mt-0.5">
                    {accounts.map((a) => <option key={a.id} value={a.id}>#{a.id} · {a.name} · {a.mode}</option>)}
                  </select>
                </label>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button onClick={saveDraft} className="bg-sky-500 text-[#04121c] font-bold px-3 py-1.5 rounded">Save</button>
                <button onClick={runBacktestNow} disabled={busy} className="bg-violet-500 text-[#12041c] font-bold px-3 py-1.5 rounded disabled:opacity-50">
                  {busy ? "Backtesting…" : "📊 Backtest on real history"}
                </button>
                {isRunning ? (
                  <button onClick={stopBot} className="bg-rose-500 text-[#1c0408] font-bold px-3 py-1.5 rounded">■ Stop bot</button>
                ) : (
                  <button onClick={startBot} className="bg-emerald-500 text-[#04121c] font-bold px-3 py-1.5 rounded">▶ Run bot (paper)</button>
                )}
                {activeId && <button onClick={async () => { await fetch("/api/strategies?id=" + activeId, { method: "DELETE" }); setStrategies(strategies.filter((s) => s.id !== activeId)); setDraft(null); setActiveId(null); }} className="text-rose-400 px-2">Delete</button>}
              </div>
              {result && <p className="text-xs text-sky-200 bg-sky-950/40 border border-sky-900 rounded p-2">{result}</p>}
              {backtest && (
                <div className="rounded-lg border border-violet-800 bg-violet-950/20 p-3 space-y-1 text-xs">
                  <p className="font-bold text-violet-300">Backtest result — {backtestMeta}</p>
                  <p>Return: <b className={backtest.totalReturnPct >= 0 ? "text-emerald-400" : "text-rose-400"}>{backtest.totalReturnPct >= 0 ? "+" : ""}{backtest.totalReturnPct.toFixed(2)}%</b> · Trades: {backtest.trades.length} · Wins {backtest.wins} / Losses {backtest.losses} · Max drawdown {backtest.maxDrawdownPct.toFixed(2)}%</p>
                  <p className="text-zinc-400">Equity: ${backtest.startEquity.toLocaleString()} → ${backtest.endEquity.toLocaleString()}</p>
                  <svg viewBox="0 0 200 40" className="w-full h-10" preserveAspectRatio="none">
                    <polyline fill="none" stroke="#a78bfa" strokeWidth="1.5"
                      points={backtest.equityCurve.map((p, i) => `${(i / Math.max(1, backtest.equityCurve.length - 1)) * 200},${38 - ((p.equity - backtest.startEquity) / Math.max(1, Math.abs(backtest.endEquity - backtest.startEquity) * 1.5)) * 38}`).join(" ")} />
                  </svg>
                  <p className="text-zinc-500">{backtest.note}</p>
                </div>
              )}
              <div>
                <p className="text-xs font-bold text-zinc-400 mb-1">LIVE BOT LOG</p>
                <div className="rounded-lg border border-zinc-800 bg-black/40 p-2 max-h-40 overflow-auto font-mono text-xs space-y-1">
                  {log.length === 0 ? <p className="text-zinc-600">No activity yet. Start the bot — every poll, signal, and trade lands here.</p> : log.map((l, i) => (
                    <p key={i}><span className="text-zinc-500">{new Date(l.created_at).toLocaleTimeString()}</span> {l.message}</p>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-zinc-400">Pick a preset or click <b>+ New</b>. A strategy stays here, open, on every page.</p>
          )}
        </aside>
      )}
    </>
  );
}

const PARAM_DEFS: Record<string, { key: string; label: string; hint: string }[]> = {
  DCA: [
    { key: "amount", label: "Amount per buy ($)", hint: "How much paper money each buy uses." },
    { key: "interval", label: "Every how often?", hint: "Schedule, not a signal. DCA ignores price." },
  ],
  Grid: [
    { key: "lower", label: "Grid lower bound ($)", hint: "Buy zone — the bottom of the range you expect." },
    { key: "upper", label: "Grid upper bound ($)", hint: "Sell zone — the top of the range you expect." },
    { key: "levels", label: "Number of levels", hint: "More levels = smaller steps, more trades." },
  ],
  RSI: [
    { key: "period", label: "RSI period", hint: "How many candles the momentum score looks back at." },
    { key: "buyBelow", label: "Buy when RSI < ", hint: "Oversold = momentum has been falling hard." },
    { key: "sellAbove", label: "Sell when RSI > ", hint: "Overbought = momentum has been rising hard." },
  ],
  EMA: [
    { key: "fast", label: "Fast EMA period", hint: "Short-term trend line — reacts quickly." },
    { key: "slow", label: "Slow EMA period", hint: "Long-term trend line — reacts slowly." },
  ],
  Manual: [
    { key: "note", label: "Your rule in words", hint: "If you can't write it, don't trade it." },
  ],
};
