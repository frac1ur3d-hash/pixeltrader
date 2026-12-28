"use client";
import { useEffect, useState } from "react";

interface Row { user: string; mode: string; start_balance: number; equity: number; return_pct: number }

export default function LeaderboardBoard({ initialScope }: { initialScope: string }) {
  const [scope, setScope] = useState(initialScope);
  const [rows, setRows] = useState<Row[]>([]);
  const [err, setErr] = useState("");
  async function load(s: string) {
    const r = await fetch(`/api/leaderboard?scope=${s}`);
    if (!r.ok) return setErr("Leaderboard unavailable.");
    setRows((await r.json()).rows ?? []);
  }
  useEffect(() => { load(scope); }, [scope]);
  return (
    <div>
      <div className="flex gap-2 mb-4">
        {(["global", "us"] as const).map((s) => (
          <button key={s} onClick={() => setScope(s)} className={`px-3 py-1.5 rounded border ${scope === s ? "border-sky-400 text-sky-300" : "border-zinc-700"}`}>
            {s === "global" ? "🌍 Global" : "🇺🇸 US"}
          </button>
        ))}
      </div>
      {err && <p className="text-amber-400 text-sm">{err}</p>}
      {rows.length === 0 ? <p className="text-zinc-400">No timed challenges yet. Be the first — <a className="text-sky-400" href="/paper">start one →</a></p> : (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-zinc-400 border-b border-zinc-800"><th className="py-2">#</th><th>Trader</th><th>Challenge</th><th className="text-right">Start</th><th className="text-right">Equity</th><th className="text-right">Return</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-zinc-900">
                <td className="py-2 text-zinc-500">{i + 1}{i === 0 ? " 🏆" : ""}</td>
                <td>{r.user}</td><td className="text-zinc-400">{r.mode}</td>
                <td className="text-right font-mono">${r.start_balance.toLocaleString()}</td>
                <td className="text-right font-mono">${r.equity.toLocaleString()}</td>
                <td className={`text-right font-mono ${r.return_pct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{r.return_pct >= 0 ? "+" : ""}{r.return_pct.toFixed(2)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-xs text-zinc-500 mt-3">Paper money only. Leaderboard winners earn the PixelTrader champion badge (digital; on-chain NFT minting is a later, optional step).</p>
    </div>
  );
}
