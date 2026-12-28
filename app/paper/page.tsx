import { getSessionUser } from "@/lib/auth";
import { getTopCoins } from "@/lib/markets";
import PaperPanelLoader from "@/components/PaperPanelLoader";

export const dynamic = "force-dynamic";

export default async function PaperPage() {
  const user = await getSessionUser();
  const coins = await getTopCoins(10);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Paper Trading — fake money, real prices</h1>
      <p className="text-zinc-400 max-w-2xl">
        Pick a starting amount, then a challenge: <b className="text-zinc-200">24h</b> or <b className="text-zinc-200">7 days</b> puts you on the
        Global or US leaderboard. <b className="text-zinc-200">Infinite</b> is a sandbox with no deadline and no ranking.
        Every trade executes at the live CoinGecko price — never a mock price.
      </p>
      {!user ? (
        <p className="rounded-xl border border-amber-800 bg-amber-950/40 p-4 text-amber-200">
          You need a free account to trade. <a href="/signup" className="text-sky-400 font-bold">Join free →</a> (sign-up starts your onboarding quests).
        </p>
      ) : (
        <PaperPanelLoader coins={coins} />
      )}
    </div>
  );
}
