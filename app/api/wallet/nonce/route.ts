import { NextResponse } from "next/server";
import { randomBytes } from "crypto";

// SIWE challenge: single-use, short-lived, stored in memory keyed by
// address. The SERVER builds the exact message, stores it, and returns
// it to the client — the client signs it verbatim, and /verify checks
// against the stored copy. This guarantees sign and verify are
// byte-identical (no rebuilt timestamp, no APP_URL drift). Brave Wallet
// rejects signatures whose URI field differs from the page origin, so
// the message is built from the request origin, not an env var.
const challenges = new Map<string, { message: string; expires: number }>();

export async function POST(req: Request) {
  const { address } = await req.json().catch(() => ({}));
  if (!/^0x[a-fA-F0-9]{40}$/.test(address ?? "")) {
    return NextResponse.json({ error: "Invalid Ethereum address." }, { status: 400 });
  }
  const nonce = randomBytes(16).toString("hex");
  const origin = new URL(req.url).origin;
  const message = [
    "PixelTrader wants you to sign in with your Ethereum account:",
    address.toLowerCase(),
    "",
    "Sign this message to link your wallet to your PixelTrader account. This does not send any funds.",
    "",
    `URI: ${origin}`,
    "Version: 1",
    "Chain ID: 1",
    `Nonce: ${nonce}`,
    `Issued At: ${new Date().toISOString()}`,
  ].join("\n");
  challenges.set(address.toLowerCase(), { message, expires: Date.now() + 5 * 60_000 });
  return NextResponse.json({ message });
}

export function takeChallenge(address: string): string | null {
  const entry = challenges.get(address.toLowerCase());
  if (!entry || entry.expires < Date.now()) {
    challenges.delete(address.toLowerCase());
    return null;
  }
  challenges.delete(address.toLowerCase()); // single-use
  return entry.message;
}
