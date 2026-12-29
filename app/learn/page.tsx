import { BOT_LESSONS } from "@/lib/content";
import { TEMPLATES } from "@/lib/templates";

export default function LearnPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Learn: build your first bot, the honest way</h1>
        <p className="mt-3"><a href="/learn/arbitrage" className="text-sky-400 font-bold">⚡ Atomic arbitrage — what it is and why most people lose at it →</a></p>
        <p className="text-zinc-400 mt-2 max-w-2xl">
          Read the lessons first. The templates below are <b className="text-zinc-200">deliberately incomplete</b> —
          they stop before any real order. If you can explain every line, you can finish them safely. If you can't,
          that's the point: keep learning.
        </p>
      </div>
      <div className="space-y-4">
        {BOT_LESSONS.map((l) => (
          <article key={l.id} className="rounded-xl border border-zinc-800 bg-[#0d1620] p-5">
            <h2 className="font-bold">{l.title} <span className="text-zinc-500 text-sm font-normal">· {l.level} · {l.minutes} min</span></h2>
            <div className="text-sm text-zinc-300 whitespace-pre-line mt-2 leading-relaxed">{l.body}</div>
          </article>
        ))}
      </div>
      <div>
        <h2 className="text-xl font-bold mb-3">Templates — incomplete by design</h2>
        <div className="space-y-4">
          {TEMPLATES.map((t) => (
            <article key={t.id} className="rounded-xl border border-amber-800 bg-amber-950/20 p-5">
              <h3 className="font-bold">{t.title} <span className="text-amber-400 text-xs font-mono">TEMPLATE · {t.level} · {t.language}</span></h3>
              <p className="text-sm text-amber-200/80 mt-1">Missing on purpose: {t.gaps.join(" · ")}</p>
              <pre className="font-mono text-xs overflow-auto bg-black/50 rounded p-4 mt-3 leading-relaxed">{t.code}</pre>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
