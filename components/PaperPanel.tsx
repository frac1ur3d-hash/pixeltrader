"use client";
import { useEffect, useState } from "react";

interface Holding { coin_id: string; qty: number; price: number; value: number }
interface Trade { id: number; symbol: string; coin_id: string; side: string; amount_usd: number; qty: number; price_usd: number; created_at: string }
interface Account {
  id: number; name: string; start_balance: number; cash: number;
  mode: string; scope: string; ends_at: string | null;
  holdings: Holding[]; trades: Trade[]; equity: number; return_pct: number;
}

export default function PaperPanel({ coins }: { coins: { id: string; symbol: string; name: string; current_price: number }[] }) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [name, setName] = useState("My first challenge");
  const [balance, setBalance] = useState("10000");
  const [mode, setMode] = useState("24h");
  const [scope, setScope] = useState("global");
  const [msg, setMsg] = useState("");
  const [coinId, setCoinId] = useState(coins[0]?.id ?? "");
  const [amount, setAmount] = useState("100");
  const [loading, setLoading] = useState(true);

  async function refresh() {
    try {
      const r = await fetch("/api/paper/accounts/list", { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        setAccounts(d.accounts ?? []);
        if (!activeId && d.accounts?.length) setActiveId(d.accounts[0].id);
      }
    } finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, []);

  async function create() {
    const r = await fetch("/api/paper/accounts", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, startBalance: Number(balance), mode, scope }),
    });
    const d = await r.json();
    if (!r.ok) return setMsg(d.error ?? "Failed to create account.");
    setActiveId(d.id);
    setMsg(`Account #${d.id} created — ${mode === "infinite" ? "infinite" : mode} · ${scope} · $${Number(balance).toLocaleString()} paper. Trade away!`);
    refresh();
  }
  async function trade(side: "buy" | "sell") {
    if (!activeId) return setMsg("Create an account first.");
    const r = await fetch("/api/paper/trade", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountId: activeId, coinId, side, amountUsd: Number(amount) }),
    });
    const d = await r.json();
    setMsg(r.ok ? `${side} $${amount} of ${coinId} @ $${d.price.toLocaleString()}` : (d.error ?? "Trade failed."));
    if (r.ok) refresh();
  }
  const active = accounts.find((a) => a.id === activeId);

  return (
    <div className="space-y-4">
      {!active && !loading && (
        <div className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5 space-y-3">
          <h2 className="font-bold">Set your starting amount</h2>
          <div className="flex gap-2 flex-wrap">
            {["1000", "10000", "50000", "100000"].map((v) => (
              <button key={v} onClick={() => setBalance(v)} className={`px-3 py-1.5 rounded border ${balance === v ? "border-sky-400 text-sky-300" : "border-zinc-700"}`}>${Number(v).toLocaleString()}</button>
            ))}
            <input value={balance} onChange={(e) => setBalance(e.target.value)} className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 w-32" placeholder="Custom $" />
          </div>
          <div className="flex gap-4 flex-wrap text-sm">
            <label>Challenge: <select value={mode} onChange={(e) => setMode(e.target.value)} className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
              <option value="24h">24 hours</option><option value="7d">7 days</option><option value="infinite">Infinite (sandbox)</option>
            </select></label>
            <label>Leaderboard: <select value={scope} onChange={(e) => setScope(e.target.value)} className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
              <option value="global">🌍 Global</option><option value="us">🇺🇸 US</option>
            </select></label>
          </div>
          <p className="text-xs text-zinc-500">Timed challenges put you on the {scope} leaderboard — most % gained wins bragging rights. Infinite mode never expires and is not ranked.</p>
          <button onClick={create} className="bg-emerald-500 text-[#04121c] font-bold px-4 py-2 rounded">Enter challenge</button>
        </div>
      )}

      {accounts.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {accounts.map((a) => (
            <button key={a.id} onClick={() => setActiveId(a.id)}
              className={`px-3 py-1.5 rounded border text-sm ${activeId === a.id ? "border-sky-400 text-sky-300" : "border-zinc-700"}`}>
              #{a.id} · {a.mode} · ${a.start_balance.toLocaleString()}
            </button>
          ))}
        </div>
      )}

      {active && (
        <>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-zinc-800 bg-[#0d1620] p-4">
              <p className="text-xs text-zinc-500">Equity (cash + holdings @ live prices)</p>
              <p className="text-2xl font-bold font-mono">${active.equity.toLocaleString()}</p>
              <p className={`text-sm font-mono ${active.return_pct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {active.return_pct >= 0 ? "+" : ""}{active.return_pct.toFixed(2)}% on ${active.start_balance.toLocaleString()} start
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#0d1620] p-4">
              <p className="text-xs text-zinc-500">Paper cash</p>
              <p className="text-2xl font-bold font-mono">${active.cash.toLocaleString()}</p>
              <p className="text-xs text-zinc-500 mt-1">{active.mode} · {active.scope} · {active.ends_at ? `ends ${new Date(active.ends_at).toLocaleString()}` : "no deadline"}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#0d1620] p-4">
              <p className="text-xs text-zinc-500">Coins you hold</p>
              <p className="text-2xl font-bold">{active.holdings.length}</p>
              <p className="text-xs text-zinc-500 mt-1">See the list below — your buys stay here until you sell.</p>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5 space-y-3">
            <h2 className="font-bold">Trade — account #{active.id} <span className="text-zinc-500 text-sm">paper only</span></h2>
            <div className="flex gap-3 flex-wrap items-end">
              <label className="text-sm">Coin<br /><select value={coinId} onChange={(e) => setCoinId(e.target.value)} className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5">
                {coins.map((c) => <option key={c.id} value={c.id}>{c.name} (${c.current_price.toLocaleString()})</option>)}
              </select></label>
              <label className="text-sm">Amount (USD)<br /><input value={amount} onChange={(e) => setAmount(e.target.value)} className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 w-28" /></label>
              <button onClick={() => trade("buy")} className="bg-emerald-500 text-[#04121c] font-bold px-4 py-2 rounded">Buy</button>
              <button onClick={() => trade("sell")} className="bg-rose-500 text-[#1c0408] font-bold px-4 py-2 rounded">Sell</button>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5">
            <h2 className="font-bold mb-3">Your holdings</h2>
            {active.holdings.length === 0 ? (
              <p className="text-zinc-400 text-sm">Nothing held yet. Buy a coin above and it will appear here — valued at the live price, updated when you refresh.</p>
            ) : (
              <table className="w-full text-sm">
                <thead><tr className="text-left text-zinc-400 border-b border-zinc-800"><th className="py-2">Coin</th><th className="text-right">Qty</th><th className="text-right">Live price</th><th className="text-right">Value</th></tr></thead>
                <tbody>
                  {active.holdings.map((h) => (
                    <tr key={h.coin_id} className="border-b border-zinc-900">
                      <td className="py-2 font-mono">{h.coin_id}</td>
                      <td className="text-right font-mono">{h.qty.toLocaleString(undefined, { maximumFractionDigits: 6 })}</td>
                      <td className="text-right font-mono">${h.price.toLocaleString()}</td>
                      <td className="text-right font-mono">${h.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5">
            <h2 className="font-bold mb-3">Trade history</h2>
            {active.trades.length === 0 ? (
              <p className="text-zinc-400 text-sm">No trades yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead><tr className="text-left text-zinc-400 border-b border-zinc-800"><th className="py-2">When</th><th>Side</th><th>Coin</th><th className="text-right">Amount</th><th className="text-right">Price</th></tr></thead>
                <tbody>
                  {active.trades.map((t) => (
                    <tr key={t.id} className="border-b border-zinc-900">
                      <td className="py-2 text-zinc-400">{new Date(t.created_at).toLocaleString()}</td>
                      <td className={t.side === "buy" ? "text-emerald-400" : "text-rose-400"}>{t.side}</td>
                      <td className="font-mono">{t.symbol}</td>
                      <td className="text-right font-mono">${t.amount_usd.toLocaleString()}</td>
                      <td className="text-right font-mono">${t.price_usd.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
      {msg && <p className="text-sm text-sky-300">{msg}</p>}
    </div>
  );
}
