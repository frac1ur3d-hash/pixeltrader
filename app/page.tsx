import PriceTable from "@/components/PriceTable";
import LiveTrackerLoader from "@/components/LiveTrackerLoader";
import { getTopCoins } from "@/lib/markets";

export const dynamic = "force-dynamic";

export default async function Home() {
  const coins = await getTopCoins(10);
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-zinc-800 bg-[#0d1620] p-6">
        <h1 className="text-2xl md:text-3xl font-bold">
          Learn crypto. Paper-trade it. <span className="text-emerald-400">Beat the leaderboard.</span>
        </h1>
        <p className="text-zinc-400 mt-2 max-w-2xl">
          Live top-10 prices, exchange guides, beginner bot templates, and a paper-trading challenge
          where strategy — not luck — wins bragging rights. Fake money only. No real exchange connections.
        </p>
        <div className="flex gap-3 mt-4 flex-wrap">
          <a href="/paper" className="bg-emerald-500 text-[#04121c] font-bold px-4 py-2 rounded">Start paper trading →</a>
          <a href="/learn" className="border border-zinc-700 px-4 py-2 rounded hover:border-sky-400">Read the bot lessons</a>
          <a href="/signup" className="border border-zinc-700 px-4 py-2 rounded hover:border-sky-400">Join free</a>
        </div>
      </section>

      <section>
        <div className="flex items-baseline gap-3">
          <h2 className="text-lg font-bold">Top 10 coins — live</h2>
          <span className="text-xs text-zinc-500">CoinGecko · refreshes every 30s · signed-in users get watchlists + alerts</span>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-[#0d1620] p-4 mt-2">
          {coins.length ? <PriceTable initial={coins} /> : (
            <p className="text-amber-400">Price feed is down right now — try again in a minute. No mock data is shown.</p>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold">Live across exchanges — every venue, one frame per coin</h2>
        <p className="text-xs text-zinc-500 mt-1">Keyless public tickers from Coinbase, Kraken, Binance US, Bitstamp, and Gemini. Auto-refreshes — watch the best bid/ask and the cross-exchange spread move.</p>
        <LiveTrackerLoader />
      </section>

      <section className="grid md:grid-cols-3 gap-4">
        {[
          ["📈 Paper challenges", "Pick a starting amount — $1k, $10k, $100k, or your own. Timed (24h / 7d) or infinite. Global or US leaderboard."],
          ["🤖 Bot templates", "Deliberately incomplete teaching templates. They stop before the risky part so you have to learn each piece yourself."],
          ["🏆 Quests & badges", "Finish onboarding quests, earn XP, and unlock digital badges. Top of the leaderboard earns the PixelTrader champion badge."],
        ].map(([t, b]) => (
          <div key={t} className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5">
            <h3 className="font-bold">{t}</h3>
            <p className="text-sm text-zinc-400 mt-1">{b}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
