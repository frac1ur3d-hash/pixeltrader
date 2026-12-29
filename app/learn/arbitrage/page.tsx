import Link from "next/link";

export default function ArbitragePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Atomic arbitrage — what it is, and why most people lose at it</h1>
        <p className="text-zinc-400 mt-2 max-w-2xl">
          The idea is tempting: buy where it's cheap, sell where it's expensive, pocket the difference. The word
          <b className="text-zinc-200"> atomic</b> is the whole trick — and the whole reason it needs serious
          infrastructure, not a script from a guide.
        </p>
      </div>

      <section className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5 space-y-3">
        <h2 className="font-bold">How it actually works</h2>
        <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-300 leading-relaxed">
          <li>Two markets price the same coin differently (e.g. Uniswap vs a CEX). The gap exists because one market just moved and the other hasn't caught up.</li>
          <li>A flash loan borrows capital with no collateral — repaid inside the <i>same transaction</i>.</li>
          <li>Buy on the cheap market, sell on the expensive one, repay the loan, keep the spread minus gas and fees.</li>
          <li><b className="text-zinc-200">Atomic</b> = all legs execute in one transaction. If any leg fails or loses money, the whole thing reverts — no half-finished trades, no exposure.</li>
        </ol>
        <p className="text-sm text-zinc-400">Unlike a normal arbitrage between two exchanges (which takes minutes and can fail halfway), an atomic one is all-or-nothing, in a single block.</p>
      </section>

      <section className="rounded-xl border border-amber-800 bg-amber-950/30 p-5 space-y-3">
        <h2 className="font-bold text-amber-300">Why it is not a beginner strategy — honestly</h2>
        <ul className="list-disc list-inside space-y-2 text-sm text-zinc-300">
          <li><b>Latency is the moat.</b> The gap closes in milliseconds. By the time a retail bot sees it, a professional searcher already took it.</li>
          <li><b>MEV competition.</b> The most profitable transactions are publicly visible in the mempool. Block builders and searchers race — and win — before your transaction lands.</li>
          <li><b>Gas and fees eat small spreads.</b> A 0.1% gap on a $1,000 trade is $1. A single Ethereum transaction can cost more than that.</li>
          <li><b>Flash-loan risk.</b> The borrowed amount is real. A mispriced leg, a reverted swap, or a bad oracle can cost you the gas plus fees, or worse.</li>
          <li><b>It is not risk-free.</b> "Atomic" removes settlement risk, not market risk — if prices move against you mid-bundle, you still lose the fees.</li>
        </ul>
      </section>

      <section className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5 space-y-3">
        <h2 className="font-bold">The honest learning path</h2>
        <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-300">
          <li>Watch two markets side by side for a week. Notice how fast gaps close.</li>
          <li>Paper-trade a <Link href="/paper" className="text-sky-400">grid strategy</Link> — the slow, boring cousin of arbitrage.</li>
          <li>Learn AMM math (constant product, slippage) and block propagation. Without it, you're guessing.</li>
          <li>Only then think about a testnet bot that <i>simulates</i> bundles and logs hypothetical P&amp;L — never mainnet money.</li>
        </ol>
        <p className="text-sm text-amber-200">PixelTrader deliberately does <b>not</b> ship an arbitrage executor. A bot that "finds" arbitrage for beginners is how people lose money. This page exists so you understand the concept before someone sells you a version of it.</p>
      </section>

      <p className="text-xs text-zinc-500">Sources: Frontier Research "A Tale of Two Arbitrages", ESMA MEV report (2025), iTech Guides flash-loan analysis. Concepts explained educationally; not financial advice.</p>
    </div>
  );
}
