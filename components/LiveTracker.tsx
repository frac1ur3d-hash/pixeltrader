"use client";
import { useEffect, useState } from "react";

interface Quote {
  exchange: string; id: string; pair: string; price: number;
  bid: number | null; ask: number | null;
  high24h: number | null; low24h: number | null;
  change24hPct: number | null; volume24h: number | null; updated: string;
}
interface CoinQuotes {
  cgId: string; symbol: string; quotes: Quote[];
  bestBid: Quote | null; bestAsk: Quote | null; spreadUsd: number | null; updated: string;
}

const VENUE_ORDER = ["coinbase", "kraken", "binance-us", "bitstamp", "gemini"];

function fmt(n: number | null, digits = 2): string {
  if (n === null || !Number.isFinite(n)) return "—";
  return n >= 1000 ? n.toLocaleString(undefined, { maximumFractionDigits: digits }) : n.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

export default function LiveTracker() {
  const [coins, setCoins] = useState<CoinQuotes[]>([]);
  const [updated, setUpdated] = useState("");
  const [error, setError] = useState("");
  const [flash, setFlash] = useState<Record<string, "up" | "down">>({});
  const [pollSec, setPollSec] = useState(15);

  async function load() {
    try {
      const r = await fetch("/api/exchanges", { cache: "no-store" });
      if (!r.ok) throw new Error("feed");
      const d = await r.json();
      const f: Record<string, "up" | "down"> = {};
      for (const c of d.coins ?? []) {
        const prev = coins.find((x) => x.cgId === c.cgId);
        if (prev) {
          const p = c.quotes.find((q: Quote) => q.id === "coinbase");
          const pp = prev.quotes.find((q) => q.id === "coinbase");
          if (p && pp && p.price !== pp.price) f[c.cgId] = p.price > pp.price ? "up" : "down";
        }
      }
      setCoins(d.coins ?? []);
      setUpdated(d.updated);
      setFlash(f);
      setError("");
    } catch {
      setError("Exchange feeds are hiccuping — retrying. Last good data stays on screen.");
    }
  }

  useEffect(() => { load(); }, []);
  useEffect(() => {
    const id = setInterval(load, pollSec * 1000);
    return () => clearInterval(id);
  }, [pollSec]);
  useEffect(() => { const id = setTimeout(() => setFlash({}), 1200); return () => clearTimeout(id); }, [coins]);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline gap-4 flex-wrap text-sm">
        <span className="text-zinc-400">Auto-refresh every
          <select value={pollSec} onChange={(e) => setPollSec(Number(e.target.value))} className="ml-1 bg-zinc-900 border border-zinc-800 rounded px-1.5 py-0.5">
            <option value={5}>5s</option><option value={15}>15s</option><option value={30}>30s</option><option value={60}>60s</option>
          </select>
        </span>
        {updated && <span className="text-zinc-500">last poll {new Date(updated).toLocaleTimeString()}</span>}
        <button onClick={load} className="text-sky-400">↻ Refresh now</button>
      </div>
      {error && <p className="text-amber-400 text-sm">{error}</p>}
      {coins.map((c) => (
        <section key={c.cgId} className={`rounded-xl border bg-[#0d1620] p-4 ${flash[c.cgId] === "up" ? "border-emerald-700" : flash[c.cgId] === "down" ? "border-rose-700" : "border-zinc-800"}`}>
          <div className="flex items-baseline gap-3 flex-wrap">
            <h3 className="font-bold text-lg">{c.symbol}</h3>
            {c.bestBid && <span className="text-xs text-emerald-400">Best bid {c.bestBid.exchange}: ${fmt(c.bestBid.bid)}</span>}
            {c.bestAsk && <span className="text-xs text-rose-400">Best ask {c.bestAsk.exchange}: ${fmt(c.bestAsk.ask)}</span>}
            {c.spreadUsd !== null && <span className="text-xs text-zinc-400">cross-exchange spread: ${fmt(c.spreadUsd)}</span>}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 mt-3">
            {VENUE_ORDER.map((vid) => {
              const q = c.quotes.find((x) => x.id === vid);
              if (!q) return (
                <div key={vid} className="rounded-lg border border-zinc-800/60 bg-black/30 p-3 text-xs text-zinc-600">
                  <p className="font-bold uppercase">{vid}</p><p className="mt-2">no quote right now</p>
                </div>
              );
              return (
                <div key={vid} className="rounded-lg border border-zinc-800 bg-black/30 p-3">
                  <p className="font-bold text-sm">{q.exchange} <span className="text-zinc-500 font-mono text-xs">{q.pair}</span></p>
                  <p className="text-xl font-mono mt-1">${fmt(q.price)}</p>
                  <p className="text-xs text-zinc-400 mt-1">
                    bid {q.bid !== null ? `$${fmt(q.bid)}` : "—"} · ask {q.ask !== null ? `$${fmt(q.ask)}` : "—"}
                  </p>
                  <p className="text-xs text-zinc-400">
                    24h {q.change24hPct !== null ? <span className={q.change24hPct >= 0 ? "text-emerald-400" : "text-rose-400"}>{q.change24hPct >= 0 ? "+" : ""}{q.change24hPct.toFixed(2)}%</span> : "—"}
                    {" "}· H {q.high24h !== null ? `$${fmt(q.high24h)}` : "—"} · L {q.low24h !== null ? `$${fmt(q.low24h)}` : "—"}
                  </p>
                  {q.volume24h !== null && <p className="text-xs text-zinc-500">vol ${fmt(q.volume24h, 0)}</p>}
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <p className="text-xs text-zinc-500">Public, keyless exchange tickers. Volumes are in each venue's own reported units (USD where stated). Prices move — a quote is a snapshot, not a fill guarantee.</p>
    </div>
  );
}
