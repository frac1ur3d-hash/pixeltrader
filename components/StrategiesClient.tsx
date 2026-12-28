"use client";
import { useState } from "react";
import { STRATEGIES } from "@/lib/content";

export default function StrategiesPage({ isPro }: { isPro: boolean }) {
  const [selected, setSelected] = useState(STRATEGIES[0].id);
  const s = STRATEGIES.find((x) => x.id === selected)!;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function checkout() {
    setBusy(true);
    const r = await fetch("/api/stripe/checkout", { method: "POST" });
    const d = await r.json();
    if (r.ok && d.url) window.location.href = d.url;
    else setMsg(d.error ?? "Checkout failed.");
    setBusy(false);
  }
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Strategy playbooks — Pro</h1>
      <p className="text-zinc-400 max-w-2xl">
        Each playbook explains <b className="text-zinc-200">how</b> and <b className="text-zinc-200">why</b> a strategy works,
        how to set it up per exchange, and what breaks it — in plain language. No copy-paste bots; you build it.
      </p>
      {!isPro && (
        <div className="rounded-xl border border-amber-800 bg-amber-950/40 p-5 flex flex-wrap gap-4 items-center">
          <p className="text-amber-200 text-sm flex-1">Pro unlocks the full strategy library, watchlists, alerts, and portfolio tracking. Paper trading stays free forever.</p>
          <button onClick={checkout} disabled={busy} className="bg-amber-500 text-black font-bold px-4 py-2 rounded disabled:opacity-50">
            {busy ? "Redirecting…" : "Go Pro — $5/mo (Stripe test mode)"}
          </button>
          {msg && <p className="text-rose-400 text-sm w-full">{msg}</p>}
        </div>
      )}
      <div className="flex gap-2 flex-wrap">
        {STRATEGIES.map((x) => (
          <button key={x.id} onClick={() => setSelected(x.id)} className={`px-3 py-1.5 rounded border ${selected === x.id ? "border-sky-400 text-sky-300" : "border-zinc-700"}`}>
            {x.name}
          </button>
        ))}
      </div>
      <article className={`rounded-xl border border-zinc-800 bg-[#0d1620] p-5 space-y-4 ${!isPro ? "opacity-60 pointer-events-none select-none" : ""}`}>
        <h2 className="text-xl font-bold">{s.name} <span className="text-sm text-zinc-500 font-normal">{s.level}</span></h2>
        <p><b className="text-sky-400">How it works:</b> {s.howItWorks}</p>
        <p><b className="text-sky-400">Why it works:</b> {s.whyItWorks}</p>
        <p><b className="text-sky-400">Explained to a 10-year-old:</b> {s.tenYearOld}</p>
        <p><b className="text-sky-400">Exchange setup:</b> {s.exchangeSetup}</p>
        <p><b className="text-amber-400">What breaks it:</b> {s.breaksWhen}</p>
        <div>
          <p className="font-bold text-sm mb-1">Parts you must build yourself:</p>
          <ul className="list-disc list-inside text-sm text-zinc-300">{s.parts.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      </article>
      {!isPro && <p className="text-sm text-zinc-500">Preview only — sign in and go Pro to read the full playbooks.</p>}
    </div>
  );
}
