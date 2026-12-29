import { NextResponse } from "next/server";
import { verifyMessage } from "ethers";
import { dbGet, dbRun } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { takeNonce, buildSiweMessage } from "@/app/api/wallet/nonce/route";

// Verify a SIWE signature and LINK the wallet to the signed-in account.
// The wallet never replaces email/Google — it is an additional identity.
// One wallet can be linked to exactly one account; one account to one wallet.
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first, then link a wallet." }, { status: 401 });
  const { address, signature } = await req.json().catch(() => ({}));
  if (!/^0x[a-fA-F0-9]{40}$/.test(address ?? "") || !signature) {
    return NextResponse.json({ error: "Address and signature required." }, { status: 400 });
  }
  const expectedNonce = takeNonce(address);
  if (!expectedNonce) return NextResponse.json({ error: "Nonce expired or missing — request a new one." }, { status: 400 });
  let recovered: string;
  try {
    recovered = verifyMessage(buildSiweMessage(address, expectedNonce), signature);
  } catch {
    return NextResponse.json({ error: "Signature verification failed." }, { status: 400 });
  }
  if (recovered.toLowerCase() !== address.toLowerCase()) {
    return NextResponse.json({ error: "Signature does not match this address." }, { status: 403 });
  }
  const takenBy = await dbGet<{ id: number }>("SELECT id FROM users WHERE wallet_address=?", [address.toLowerCase()]);
  if (takenBy && takenBy.id !== user.id) {
    return NextResponse.json({ error: "This wallet is already linked to another account." }, { status: 409 });
  }
  await dbRun("UPDATE users SET wallet_address=? WHERE id=?", [address.toLowerCase(), user.id]);
  return NextResponse.json({ ok: true, wallet: address.toLowerCase() });
}
