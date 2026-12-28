import { EXCHANGES } from "@/lib/content";

export default function ExchangesPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Coin exchanges — US beginner guide</h1>
      <p className="text-zinc-400 max-w-2xl">
        Where to actually buy crypto. Fees, US availability, and what each venue is good at.
        No affiliate links here — learn first, decide yourself. Fees change; verify on the exchange before funding.
      </p>
      <div className="grid md:grid-cols-2 gap-4">
        {EXCHANGES.map((e) => (
          <article key={e.id} className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5 space-y-3">
            <div className="flex items-baseline gap-3 flex-wrap">
              <h2 className="text-lg font-bold">{e.name}</h2>
              <span className={`text-xs px-2 py-0.5 rounded ${e.usAvailable ? "bg-emerald-900 text-emerald-300" : "bg-rose-900 text-rose-300"}`}>
                {e.usAvailable ? "✓ US available" : "✗ Not US"}
              </span>
              <span className="text-zinc-500 text-sm">{e.country}</span>
            </div>
            <dl className="text-sm space-y-1">
              <div className="flex justify-between"><dt className="text-zinc-400">Maker / Taker fee</dt><dd className="font-mono">{e.makerFee} / {e.takerFee}</dd></div>
            </dl>
            <p className="text-sm"><span className="text-emerald-400 font-bold">Best for:</span> {e.bestFor}</p>
            <p className="text-sm"><span className="text-amber-400 font-bold">Watch out:</span> {e.watchOut}</p>
            <div className="flex gap-4 text-sm">
              <a href={e.signupUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400">Exchange ↗</a>
              <a href={e.apiDocs} target="_blank" rel="noopener noreferrer" className="text-sky-400">API docs ↗</a>
            </div>
          </article>
        ))}
      </div>
      <p className="text-xs text-zinc-500">Educational directory. PixelTrader receives no payment for these listings.</p>
    </div>
  );
}
