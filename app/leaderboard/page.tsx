import LeaderboardBoard from "@/components/LeaderboardBoard";

export default function LeaderboardPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">🏆 Leaderboard — paper challenges only</h1>
      <p className="text-zinc-400 max-w-2xl">Timed 24h / 7d challenges, ranked by % return on your starting amount. Strategy wins — not a bigger starting balance.</p>
      <LeaderboardBoard initialScope="global" />
    </div>
  );
}
