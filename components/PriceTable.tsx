"use client";
import { useEffect, useState } from "react";

interface Coin {
  id: string; symbol: string; name: string; image: string;
  current_price: number; market_cap: number; price_change_percentage_24h: number;
}

export default function PriceTable({ initial }: { initial: Coin[] }) {
  const [coins, setCoins] = useState(initial);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState<Record<string, "up" | "down">>({});

  async function refresh() {
    try {
      const r = await fetch("/api/prices", { cache: "no-store" });
      const d = await r.json();
      if (!d.coins) throw new Error("bad response");
      const next: Coin[] = d.coins;
      const f: Record<string, "up" | "down"> = {};
      next.forEach((c, i) => {
        if (initial[i] && c.current_price !== initial[i].current_price) {
          f[c.id] = c.current_price > initial[i].current_price ? "up" : "down";
        }
      });
      setFlash(f);
      setCoins(next);
      setError("");
    } catch {
      setError("Price feed hiccup — showing last good data.");
    }
  }
  useEffect(() => {
    const id = setInterval(refresh, 30_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const id = setTimeout(() => setFlash({}), 1200);
    return () => clearTimeout(id);
  }, [coins]);

  return (
    <div>
      {error && <p className="text-amber-400 text-sm mb-3">{error}</p>}
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-zinc-400 border-b border-zinc-800">
            <th className="py-2">#</th><th>Coin</th><th className="text-right">Price</th>
            <th className="text-right">24h</th><th className="text-right hidden md:table-cell">Market cap</th>
          </tr>
        </thead>
        <tbody>
          {coins.map((c, i) => (
            <tr key={c.id} className={`border-b border-zinc-900 ${flash[c.id] === "up" ? "bg-emerald-950/40" : flash[c.id] === "down" ? "bg-rose-950/40" : ""}`}>
              <td className="py-2.5 text-zinc-500">{i + 1}</td>
              <td><span className="flex items-center gap-2"><img src={c.image} alt="" className="w-6 h-6" /><span className="font-medium">{c.name}</span><span className="text-zinc-500 uppercase text-xs">{c.symbol}</span></span></td>
              <td className="text-right font-mono">${c.current_price.toLocaleString(undefined, { maximumFractionDigits: c.current_price < 1 ? 6 : 2 })}</td>
              <td className={`text-right font-mono ${c.price_change_percentage_24h == null ? "text-zinc-500" : c.price_change_percentage_24h >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{c.price_change_percentage_24h == null ? "—" : `${c.price_change_percentage_24h >= 0 ? "+" : ""}${c.price_change_percentage_24h.toFixed(2)}%`}</td>
              <td className="text-right font-mono hidden md:table-cell">${(c.market_cap / 1e9).toFixed(1)}B</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-zinc-500 mt-3">Live from CoinGecko (free, ~60s refresh). Not financial advice.</p>
    </div>
  );
}
