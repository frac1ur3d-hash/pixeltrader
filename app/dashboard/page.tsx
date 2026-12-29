import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { dbGet, dbAll } from "@/lib/db";
import { getTopCoins } from "@/lib/markets";
import PaperPanel from "@/components/PaperPanel";
import WalletLink from "@/components/WalletLink";

export const dynamic = "force-dynamic";

const QUESTS = [
  { id: "first-account", xp: 50, title: "Create your first paper account" },
  { id: "first-trade", xp: 75, title: "Make your first paper trade" },
  { id: "read-lesson", xp: 25, title: "Read a bot lesson" },
  { id: "read-strategy", xp: 40, title: "Open a strategy explainer" },
  { id: "watchlist", xp: 25, title: "Add a coin to your watchlist" },
];

export default async function Dashboard() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const row = await dbGet<{ xp: number; badges: string; wallet_address: string | null }>("SELECT xp, badges, wallet_address FROM users WHERE id=?", [user.id]);
  const accounts = await dbAll<{
    id: number; name: string; start_balance: number; cash: number; mode: string; scope: string; ends_at: string | null; status: string;
  }>("SELECT * FROM paper_accounts WHERE user_id=? ORDER BY created_at DESC", [user.id]);
  const done = new Set((await dbAll<{ quest_id: string }>("SELECT quest_id FROM quests_done WHERE user_id=?", [user.id])).map((r) => r.quest_id));
  const coins = await getTopCoins(10);
  const watchlist = await dbAll<{ coin_id: string }>("SELECT coin_id FROM watchlist WHERE user_id=?", [user.id]);

  return (
    <div className="space-y-6">
      <div className="flex items-baseline gap-4 flex-wrap">
        <h1 className="text-2xl font-bold">Welcome back, {user.name || user.email}</h1>
        <span className="text-amber-400 font-terminal">⭐ {row?.xp ?? 0} XP</span>
        {user.is_pro && <span className="bg-amber-500 text-black text-xs font-bold px-2 py-1 rounded">PRO</span>}
      </div>

      <section className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5">
        <h2 className="font-bold mb-1">🔗 Web3 wallet</h2>
        <p className="text-sm text-zinc-400 mb-3">Linking a wallet adds a second sign-in identity and unlocks wallet-aware features (badges, future NFT minting). Email/Google stays your main login. Signing a message is free and moves no funds.</p>
        <WalletLink linked={row?.wallet_address ?? null} />
      </section>

      <section className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5">
        <h2 className="font-bold mb-3">🏁 Onboarding quests</h2>
        <ul className="space-y-2 text-sm">
          {QUESTS.map((q) => (
            <li key={q.id} className="flex gap-2">
              <span>{done.has(q.id) ? "✅" : "⬜"}</span>
              <span className={done.has(q.id) ? "text-zinc-500 line-through" : ""}>{q.title}</span>
              <span className="text-zinc-500">+{q.xp} XP</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-zinc-500 mt-3">Badges are digital achievements. A champion PixelTrader NFT can be minted later for leaderboard winners — no real NFTs yet, nothing to buy.</p>
      </section>

      <section className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5">
        <h2 className="font-bold mb-3">Paper accounts</h2>
        {accounts.length === 0 ? <p className="text-zinc-400 text-sm">No accounts yet — create one below.</p> : (
          <ul className="space-y-2 text-sm">
            {accounts.map((a) => (
              <li key={a.id} className="flex justify-between border-b border-zinc-800 pb-2">
                <span>{a.name} · {a.mode} · {a.scope} {a.ends_at ? `· ends ${a.ends_at.slice(0, 16).replace("T", " ")}` : ""}</span>
                <span className="font-mono">cash ${a.cash.toLocaleString()} / start ${a.start_balance.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PaperPanel coins={coins} />

      <section className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5">
        <h2 className="font-bold mb-3">Watchlist {user.is_pro ? "" : "(Pro)"}</h2>
        {!user.is_pro ? (
          <p className="text-sm text-zinc-400">Watchlists, alerts and portfolio tracking are Pro features. <a href="/strategies" className="text-sky-400">See what's in Pro →</a></p>
        ) : watchlist.length === 0 ? <p className="text-sm text-zinc-400">Empty — add coins from the markets page.</p> : (
          <ul className="text-sm">{watchlist.map((w) => <li key={w.coin_id}>{w.coin_id}</li>)}</ul>
        )}
      </section>
    </div>
  );
}
