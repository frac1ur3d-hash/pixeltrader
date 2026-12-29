import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import StrategyDockMount from "@/components/StrategyDockMount";
import "./globals.css";

export const metadata: Metadata = {
  title: "PixelTrader — Learn crypto, paper-trade, beat the leaderboard",
  description:
    "Top-10 live crypto prices, exchange guides, beginner-friendly bot templates, and a paper-trading challenge. Educational only — no real money.",
};

const NAV = [
  { href: "/", label: "Markets" },
  { href: "/paper", label: "Paper Trading" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/exchanges", label: "Exchanges" },
  { href: "/learn", label: "Learn + Bots" },
  { href: "/strategies", label: "Strategies (Pro)" },
  { href: "/stocks", label: "Stocks Screener" },
];

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col">
        <header className="border-b border-zinc-800 bg-[#0a0f14] sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-5 flex-wrap">
            <Link href="/" className="font-terminal font-bold text-lg tracking-tight">
              <span className="text-emerald-400">▮</span> Pixel<span className="text-sky-400">Trader</span>
              <span className="text-zinc-500 text-xs ml-2 hidden sm:inline">PAPER ONLY · NO REAL MONEY</span>
            </Link>
            <nav className="flex gap-4 text-sm flex-wrap">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="text-zinc-300 hover:text-sky-400">
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex gap-3 items-center text-sm">
              {user ? (
                <>
                  <span className="text-zinc-300">
                    {user.name || user.email} {user.is_pro && <span className="text-amber-400 font-bold">PRO</span>}
                  </span>
                  <Link href="/dashboard" className="text-sky-400">Dashboard</Link>
                  <form action="/api/auth/logout" method="post">
                    <button className="text-zinc-400 hover:text-zinc-200">Sign out</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login" className="text-zinc-300 hover:text-sky-400">Sign in</Link>
                  <Link href="/signup" className="bg-sky-500 text-[#04121c] font-bold px-3 py-1.5 rounded">Join free</Link>
                </>
              )}
            </div>
          </div>
        </header>
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6">{children}</main>
        {user && <StrategyDockMount />}
        <footer className="border-t border-zinc-800 bg-[#0a0f14] px-4 py-4 text-xs text-zinc-500">
          <div className="max-w-7xl mx-auto space-y-1">
            <p className="font-bold text-zinc-400">⚠ EDUCATIONAL ONLY — NOT FINANCIAL ADVICE.</p>
            <p>
              PixelTrader is for learning. Prices are live public data (CoinGecko / Coinbase / Yahoo Finance).
              Paper trading uses fake money only — this site never connects to a real exchange, never moves real
              funds, and bot templates are deliberately incomplete teaching aids. Doing better than average is not
              guaranteed; most trading strategies lose money over time. Do your own research.
            </p>
            <p>© {new Date().getFullYear()} PixelTrader. Built for learners.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
