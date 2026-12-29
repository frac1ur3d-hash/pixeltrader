"use client";
import { useState } from "react";

declare global {
  interface Window { ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> } }
}

export default function WalletLink({ linked }: { linked: string | null }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function link() {
    if (!window.ethereum) { setStatus("No browser wallet detected. Install MetaMask, Coinbase Wallet, or another EIP-1193 wallet first."); return; }
    setBusy(true);
    try {
      const accounts = (await window.ethereum.request({ method: "eth_requestAccounts" })) as string[];
      const address = accounts[0];
      if (!address) return setStatus("No account selected.");
      const r = await fetch("/api/wallet/nonce", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address }),
      });
      if (!r.ok) return setStatus("Could not start linking — try again.");
      const { nonce } = await r.json();
      const message = [
        "PixelTrader wants you to sign in with your Ethereum account:",
        address.toLowerCase(),
        "",
        "Sign this message to link your wallet to your PixelTrader account. This does not send any funds.",
        "",
        `URI: ${window.location.origin}`,
        "Version: 1",
        "Chain ID: 1",
        `Nonce: ${nonce}`,
        `Issued At: ${new Date().toISOString()}`,
      ].join("\n");
      const signature = await window.ethereum.request({
        method: "personal_sign", params: [message, address],
      });
      const v = await fetch("/api/wallet/verify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, signature }),
      });
      const d = await v.json();
      if (!v.ok) return setStatus(d.error ?? "Verification failed.");
      setStatus(`Wallet linked: ${d.wallet} — reload to see it on your profile.`);
    } catch (e) {
      setStatus(e instanceof Error ? `Linking cancelled or failed: ${e.message}` : "Linking failed.");
    } finally { setBusy(false); }
  }

  if (linked) return <p className="text-sm text-emerald-400">🔗 Wallet linked: <span className="font-mono">{linked}</span></p>;
  return (
    <div className="space-y-2">
      <button onClick={link} disabled={busy} className="border border-zinc-700 px-4 py-2 rounded hover:border-sky-400 disabled:opacity-50">
        {busy ? "Waiting for wallet…" : "🔗 Link a wallet (MetaMask / Coinbase)"}
      </button>
      {status && <p className="text-sm text-zinc-300">{status}</p>}
    </div>
  );
}
