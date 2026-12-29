import { NextResponse } from "next/server";
import { randomBytes } from "crypto";

// SIWE nonce: single-use, short-lived. Stored in memory keyed by address;
// in production this should be Redis, but for a link-only feature a
// process-local store is acceptable and honest (a restart just means
// "request a new nonce"). The nonce binds the signature to THIS site,
// THIS session — a signature replayed elsewhere is worthless.
const nonces = new Map<string, { nonce: string; expires: number }>();

export async function POST(req: Request) {
  const { address } = await req.json().catch(() => ({}));
  if (!/^0x[a-fA-F0-9]{40}$/.test(address ?? "")) {
    return NextResponse.json({ error: "Invalid Ethereum address." }, { status: 400 });
  }
  const nonce = randomBytes(16).toString("hex");
  nonces.set(address.toLowerCase(), { nonce, expires: Date.now() + 5 * 60_000 });
  return NextResponse.json({ nonce });
}

export function takeNonce(address: string): string | null {
  const entry = nonces.get(address.toLowerCase());
  if (!entry || entry.expires < Date.now()) {
    nonces.delete(address.toLowerCase());
    return null;
  }
  nonces.delete(address.toLowerCase()); // single-use
  return entry.nonce;
}

export function buildSiweMessage(address: string, nonce: string): string {
  return [
    "PixelTrader wants you to sign in with your Ethereum account:",
    address.toLowerCase(),
    "",
    "Sign this message to link your wallet to your PixelTrader account. This does not send any funds.",
    "",
    `URI: ${process.env.APP_URL ?? "http://localhost:3000"}`,
    `Version: 1`,
    `Chain ID: 1`,
    `Nonce: ${nonce}`,
    `Issued At: ${new Date().toISOString()}`,
  ].join("\n");
}
