import { screenStocks } from "@/lib/markets";

// Small/mid-cap universe for screening — a watchlist, not a prediction.
// Screening = filtering on observable facts (price move, market size).
const UNIVERSE = ["AAPL", "MSFT", "NVDA", "AMZN", "TSLA", "META", "GOOGL", "AMD", "PLTR", "COIN", "HOOD", "RDDT", "ARM", "SMCI", "UBER", "SHOP"];

export const dynamic = "force-dynamic";

export default async function StocksPage() {
  const rows = await screenStocks(UNIVERSE);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Stock screener — data, not predictions</h1>
      <p className="text-zinc-400 max-w-2xl">
        This shows <b className="text-zinc-200">observable facts</b>: today's price move and market size.
        It does <b className="text-zinc-200">not</b> predict which stocks will be "big in a few months" — nobody can
        honestly do that, and anyone selling that claim is selling you something. Screen, research, then decide.
      </p>
      <div className="rounded-xl border border-zinc-800 bg-[#0d1620] p-4">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-zinc-400 border-b border-zinc-800"><th className="py-2">Symbol</th><th>Company</th><th className="text-right">Price</th><th className="text-right">Today</th><th className="text-right hidden md:table-cell">Market cap</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.symbol} className="border-b border-zinc-900">
                <td className="py-2.5 font-mono">{r.symbol}</td>
                <td className="text-zinc-400">{r.name ?? "—"}</td>
                <td className="text-right font-mono">${r.price.toLocaleString()}</td>
                <td className={`text-right font-mono ${r.dayChangePct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{r.dayChangePct >= 0 ? "+" : ""}{r.dayChangePct.toFixed(2)}%</td>
                <td className="text-right font-mono hidden md:table-cell">{r.marketCap ? `$${(r.marketCap / 1e9).toFixed(1)}B` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-zinc-500 mt-3">Sorted by today's % move (Yahoo Finance, free). Screening highlights what to <i>research</i>, never what to buy.</p>
      </div>
    </div>
  );
}
