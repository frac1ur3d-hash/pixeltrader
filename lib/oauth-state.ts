import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Stateless OAuth `state`: HMAC-signed and expiring, no cookie.
// Brave Shields (and other strict browsers) drop cookies set on the
// 307 redirect to Google, so a cookie-backed state fails on return even
// with Secure/SameSite=Lax. A signed state travels in the query string
// and needs no storage on either side — sign and verify are symmetric
// and an attacker cannot forge one without AUTH_SECRET.
const SECRET = process.env.AUTH_SECRET ?? "dev-only-change-me";
const TTL_MS = 10 * 60_000;

export function createOAuthState(): string {
  const payload = `${randomBytes(16).toString("hex")}.${Date.now() + TTL_MS}`;
  const sig = createHmac("sha256", SECRET).update(payload).digest("hex");
  return `${Buffer.from(payload).toString("base64url")}.${sig}`;
}

export function verifyOAuthState(state: string | null): boolean {
  if (!state) return false;
  const [encoded, sig] = state.split(".");
  if (!encoded || !sig) return false;
  let payload: string;
  try {
    payload = Buffer.from(encoded, "base64url").toString("utf8");
  } catch {
    return false;
  }
  const expected = createHmac("sha256", SECRET).update(payload).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  const exp = Number(payload.split(".")[1]);
  return Number.isFinite(exp) && exp > Date.now();
}
