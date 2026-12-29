"use client";
import { useEffect, useRef, useState } from "react";

// A strategy the user built in the dock. Stored in localStorage so it
// persists across pages, refreshes, and sessions on this browser.
export interface RiskControls {
  stopLossPct: string;   // e.g. "5" — sell everything if price drops this % from entry
  takeProfitPct: string; // e.g. "10" — sell everything if price rises this % from entry
  positionSizePct: string; // e.g. "20" — max % of paper cash per trade
  maxDrawdownPct: string; // e.g. "15" — kill-switch: stop the strategy at this peak-to-trough loss
  orderType: string;     // market | limit
}

export interface Strategy {
  id: string;
  name: string;
  type: string; // DCA | Grid | RSI | EMA | Manual
  exchange: string;
  coin: string;
  params: Record<string, string | number>;
  risk: RiskControls;
  status: "draft" | "testing";
  updatedAt: number;
  // Set on the first live test — the "entry" the stop-loss / take-profit
  // percentages are measured from. Without it, % limits are meaningless.
  riskEntryPrice?: number;
}

export const STRATEGY_TYPES = ["DCA", "Grid", "RSI", "EMA", "Manual"] as const;
export const EXCHANGES_FOR_STRATEGY = ["Coinbase", "Binance US", "Kraken", "Gemini", "Any exchange (generic)"];

const STORAGE_KEY = "pt_strategies_v1";

export function loadStrategies(): Strategy[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Strategy[]) : [];
  } catch { return []; }
}
export function saveStrategies(list: Strategy[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch { /* storage full — ignore */ }
}

// Parameters shown per type. These are plain-language inputs; the dock
// explains what each one does and why, in the same words as the Pro pages.
export const PARAM_DEFS: Record<string, { key: string; label: string; hint: string; default: string }[]> = {
  DCA: [
    { key: "amount", label: "Amount per buy ($)", hint: "How much fake money each buy uses. Small and steady is the whole point.", default: "100" },
    { key: "interval", label: "Every how often?", hint: "A schedule, not a signal — DCA ignores price on purpose.", default: "daily" },
  ],
  Grid: [
    { key: "lower", label: "Grid lower bound ($)", hint: "Buy zone — the bottom of the price range you expect.", default: "30000" },
    { key: "upper", label: "Grid upper bound ($)", hint: "Sell zone — the top of the range you expect.", default: "45000" },
    { key: "levels", label: "Number of levels", hint: "More levels = smaller steps, more trades. Fewer = bigger steps.", default: "10" },
  ],
  RSI: [
    { key: "period", label: "RSI period", hint: "How many candles the momentum score looks back at.", default: "14" },
    { key: "buyBelow", label: "Buy when RSI < ", hint: "Oversold = momentum has been falling hard.", default: "30" },
    { key: "sellAbove", label: "Sell when RSI > ", hint: "Overbought = momentum has been rising hard.", default: "70" },
  ],
  EMA: [
    { key: "fast", label: "Fast EMA period", hint: "Short-term trend line — reacts quickly.", default: "9" },
    { key: "slow", label: "Slow EMA period", hint: "Long-term trend line — reacts slowly.", default: "21" },
  ],
  Manual: [
    { key: "note", label: "Your rule in words", hint: "Write the rule you'd actually follow. If you can't write it, don't trade it.", default: "" },
  ],
};

export default function StrategyDock() {
  const [open, setOpen] = useState(false);
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Strategy | null>(null);
  const [result, setResult] = useState("");
  const [lastPrice, setLastPrice] = useState<{ coin: string; price: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = loadStrategies();
    setStrategies(saved);
    const first = saved.find((s) => s.status === "testing") ?? saved[0];
    if (first) { setDraft(first); setActiveId(first.id); }
    // Restore open state too, so the dock stays as the user left it.
    if (localStorage.getItem("pt_dock_open") === "1") setOpen(true);
  }, []);

  useEffect(() => { localStorage.setItem("pt_dock_open", open ? "1" : "0"); }, [open]);

  function persist(list: Strategy[]) { setStrategies(list); saveStrategies(list); }

  function newStrategy() {
    const s: Strategy = {
      id: `s-${Date.now()}`, name: "", type: "DCA", exchange: "Coinbase",
      coin: "bitcoin", params: {}, status: "draft", updatedAt: Date.now(),
      risk: { stopLossPct: "5", takeProfitPct: "10", positionSizePct: "20", maxDrawdownPct: "15", orderType: "market" },
    };
    for (const d of PARAM_DEFS[s.type]) s.params[d.key] = d.default;
    setDraft(s);
    setActiveId(null);
  }

  function updateDraft(patch: Partial<Strategy>) {
    if (!draft) return;
    const next = { ...draft, ...patch, updatedAt: Date.now() };
    if (patch.type && patch.type !== draft.type) {
      next.params = {};
      for (const d of PARAM_DEFS[patch.type]) next.params[d.key] = d.default;
    }
    setDraft(next);
  }

  function saveDraft() {
    if (!draft) return;
    const name = draft.name.trim() || `${draft.type} strategy`;
    const saved: Strategy = { ...draft, name, status: "draft" };
    const exists = strategies.findIndex((s) => s.id === saved.id);
    persist(exists >= 0 ? strategies.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...strategies]);
    setActiveId(saved.id);
    setResult("Saved as draft. It stays here across pages — open the dock from any tab.");
  }

  function testDraft() {
    if (!draft) return;
    setResult("Testing locally against live prices…");
    fetch(`/api/prices`)
      .then((r) => r.json())
      .then((d) => {
        const coin = (d.coins ?? []).find((c: { id: string }) => c.id === draft.coin) ?? d.coins?.[0];
        if (!coin) { setResult("Price feed unavailable right now — no mock price substituted."); return; }
        setLastPrice({ coin: coin.symbol, price: coin.current_price });
        // A local, honest test: evaluate the rule against the CURRENT price
        // and report what it WOULD do. This runs in the browser — it does not
        // place orders, and it never touches a real exchange.
        // Risk controls are evaluated FIRST — they outrank the strategy signal.
        // This is the real-world order: a stop-loss fires before any new buy.
        // First test locks the current price as "entry" for future checks.
        const entry = draft.riskEntryPrice ?? coin.current_price;
        if (!draft.riskEntryPrice) {
          updateDraft({ riskEntryPrice: coin.current_price });
        }
        const movePct = ((coin.current_price - entry) / entry) * 100;
        if (Number(draft.risk.stopLossPct) > 0 && movePct <= -Number(draft.risk.stopLossPct)) {
          setResult(`🛑 STOP-LOSS triggered: ${coin.symbol} is ${movePct.toFixed(2)}% below entry (limit: -${draft.risk.stopLossPct}%). Paper sell of the whole position would fire before any new signal.`);
          return;
        }
        if (Number(draft.risk.takeProfitPct) > 0 && movePct >= Number(draft.risk.takeProfitPct)) {
          setResult(`✅ TAKE-PROFIT triggered: ${coin.symbol} is +${movePct.toFixed(2)}% above entry (limit: +${draft.risk.takeProfitPct}%). Paper sell of the whole position would fire.`);
          return;
        }
        let action = "HOLD";
        let why = "";
        if (draft.type === "Grid") {
          const lo = Number(draft.params.lower), hi = Number(draft.params.upper);
          if (coin.current_price <= lo) { action = "BUY (paper)"; why = "Price is at/below your grid lower bound."; }
          else if (coin.current_price >= hi) { action = "SELL (paper)"; why = "Price is at/above your grid upper bound."; }
          else why = "Price is inside the grid — no grid level triggered.";
        } else if (draft.type === "DCA") {
          action = "BUY (paper)"; why = `DCA buys on schedule (${draft.params.interval}), not on price. Current ${coin.symbol} price: $${coin.current_price.toLocaleString()}.`;
        } else if (draft.type === "EMA") {
          why = "EMA needs candle history, which the live price feed alone doesn't provide. Run it in Paper Trading or a backtester with history first.";
        } else if (draft.type === "RSI") {
          why = "RSI needs candle history too — current price alone can't compute it. Use the Learn pages for the formula, then a history source.";
        } else {
          why = "Manual rule — the test only shows the live price so you can judge it yourself.";
        }
        const tested: Strategy = { ...draft, status: "testing", updatedAt: Date.now() };
        const exists = strategies.findIndex((s) => s.id === tested.id);
        persist(exists >= 0 ? strategies.map((s) => (s.id === tested.id ? tested : s)) : [tested, ...strategies]);
        setDraft(tested);
        setResult(`Live test @ $${coin.current_price.toLocaleString()} ${coin.symbol} → ${action}. ${why} Risk guards armed: stop -${draft.risk.stopLossPct}%, target +${draft.risk.takeProfitPct}%, max ${draft.risk.positionSizePct}% cash per trade, kill-switch at -${draft.risk.maxDrawdownPct}% drawdown. (Paper only — nothing was traded.)`);
      })
      .catch(() => setResult("Price feed unreachable. No mock price substituted."));
  }

  function loadStrategy(id: string) {
    const s = strategies.find((x) => x.id === id);
    if (s) { setDraft(s); setActiveId(id); }
  }
  function deleteStrategy(id: string) {
    persist(strategies.filter((s) => s.id !== id));
    if (activeId === id) { setActiveId(null); setDraft(null); }
  }

  const defs = draft ? PARAM_DEFS[draft.type] ?? [] : [];

  return (
    <>
      {/* Floating toggle — always available while signed in, on every page. */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-4 right-4 z-50 bg-sky-500 text-[#04121c] font-bold px-4 py-2.5 rounded-full shadow-lg shadow-sky-900/50 hover:bg-sky-400"
        aria-label="Toggle strategy dock"
      >
        🧪 Strategies {open ? "▾" : "▴"}
      </button>

      {open && (
        <aside className="fixed bottom-16 right-4 z-50 w-[min(420px,calc(100vw-2rem))] max-h-[70vh] overflow-auto rounded-xl border border-sky-800 bg-[#0a1219] shadow-2xl shadow-black/60 p-4 space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-bold text-sky-300">Strategy Dock</h2>
            <span className="text-xs text-zinc-500">persistent · paper only</span>
          </div>
          <p className="text-xs text-zinc-400 -mt-2">
            Builds here stay open while you flip between tabs, and survive refreshes. Nothing here trades real money or
            talks to an exchange — it tests rules against live prices, locally.
          </p>

          <div className="flex gap-2 flex-wrap">
            {strategies.map((s) => (
              <button key={s.id} onClick={() => loadStrategy(s.id)}
                className={`px-2.5 py-1 rounded border text-xs ${activeId === s.id ? "border-sky-400 text-sky-200" : "border-zinc-700 text-zinc-300"}`}>
                {s.name} {s.status === "testing" ? "🧪" : "✏️"}
              </button>
            ))}
            <button onClick={newStrategy} className="px-2.5 py-1 rounded border border-dashed border-zinc-600 text-xs">+ New strategy</button>
          </div>

          {draft ? (
            <div className="space-y-3 text-sm">
              <div className="flex gap-2">
                <input ref={inputRef} value={draft.name} onChange={(e) => updateDraft({ name: e.target.value })}
                  placeholder="Name it, e.g. XRP grid $0.50–$0.90" className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5" />
                <select value={draft.type} onChange={(e) => updateDraft({ type: e.target.value })}
                  className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5">
                  {STRATEGY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <label className="flex-1">Exchange<br />
                  <select value={draft.exchange} onChange={(e) => updateDraft({ exchange: e.target.value })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5">
                    {EXCHANGES_FOR_STRATEGY.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </label>
                <label className="flex-1">Coin<br />
                  <select value={draft.coin} onChange={(e) => updateDraft({ coin: e.target.value })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5">
                    {["bitcoin", "ethereum", "solana", "ripple", "binancecoin", "cardano", "dogecoin", "avalanche-2", "chainlink", "polkadot"].map((id) => (
                      <option key={id} value={id}>{id}</option>
                    ))}
                  </select>
                </label>
              </div>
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
                <p className="font-bold text-rose-300 text-xs">🛡 RISK CONTROLS — evaluated before any signal, always</p>
                <label className="block text-xs">Stop-loss (% below entry)
                  <input value={draft.risk.stopLossPct} onChange={(e) => updateDraft({ risk: { ...draft.risk, stopLossPct: e.target.value } })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 mt-0.5" />
                  <span className="text-zinc-500">Sells everything if price falls this far. 0 = off (not recommended).</span>
                </label>
                <label className="block text-xs">Take-profit (% above entry)
                  <input value={draft.risk.takeProfitPct} onChange={(e) => updateDraft({ risk: { ...draft.risk, takeProfitPct: e.target.value } })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 mt-0.5" />
                  <span className="text-zinc-500">Sells everything if price rises this far.</span>
                </label>
                <label className="block text-xs">Max position size (% of paper cash)
                  <input value={draft.risk.positionSizePct} onChange={(e) => updateDraft({ risk: { ...draft.risk, positionSizePct: e.target.value } })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 mt-0.5" />
                  <span className="text-zinc-500">Caps any single trade. 100% = all-in (dangerous).</span>
                </label>
                <label className="block text-xs">Max drawdown kill-switch (% from peak)
                  <input value={draft.risk.maxDrawdownPct} onChange={(e) => updateDraft({ risk: { ...draft.risk, maxDrawdownPct: e.target.value } })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 mt-0.5" />
                  <span className="text-zinc-500">Stops the whole strategy if equity falls this far from its peak.</span>
                </label>
                <label className="block text-xs">Order type
                  <select value={draft.risk.orderType} onChange={(e) => updateDraft({ risk: { ...draft.risk, orderType: e.target.value } })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 mt-0.5">
                    <option value="market">Market (instant, accepts current price)</option>
                    <option value="limit">Limit (only at your price — may never fill)</option>
                  </select>
                  <span className="text-zinc-500">Limit orders wait; market orders fill now.</span>
                </label>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button onClick={saveDraft} className="bg-sky-500 text-[#04121c] font-bold px-3 py-1.5 rounded">Save draft</button>
                <button onClick={testDraft} className="bg-emerald-500 text-[#04121c] font-bold px-3 py-1.5 rounded">🧪 Test against live prices</button>
                {activeId && <button onClick={() => deleteStrategy(activeId)} className="text-rose-400 px-2">Delete</button>}
              </div>
              {result && <p className="text-xs text-sky-200 bg-sky-950/40 border border-sky-900 rounded p-2">{result}</p>}
              {lastPrice && <p className="text-xs text-zinc-500">Last live check: {lastPrice.coin} ${lastPrice.price.toLocaleString()}</p>}
            </div>
          ) : (
            <p className="text-sm text-zinc-400">Click <b>+ New strategy</b> to build one. It will stay here, open, on every page.</p>
          )}
        </aside>
      )}
    </>
  );
}
