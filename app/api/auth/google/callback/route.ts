import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { dbGet, dbRun } from "@/lib/db";
import { signSession, setSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const store = await cookies();
  const expected = store.get("oauth_state")?.value;
  if (!code || !state || !expected || state !== expected) {
    // Missing expected state usually means the cookie was dropped in
    // transit (strict browser / Shields) — tell the user to retry
    // rather than showing a cryptic rejection.
    return NextResponse.json({
      error: expected
        ? "OAuth state mismatch — please try signing in again."
        : "Sign-in state was lost (browser blocked the cookie). Disable Shields for this site, then try again.",
    }, { status: 400 });
  }
  // One-time use: clear before exchanging the code so a replayed
  // callback can't reuse the same state.
  store.set("oauth_state", "", { httpOnly: true, maxAge: 0, path: "/", secure: true, sameSite: "lax" });
  const clientId = process.env.GOOGLE_CLIENT_ID!;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET!;
  const redirect = `${process.env.APP_URL ?? "http://localhost:3000"}/api/auth/google/callback`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirect, grant_type: "authorization_code" }),
  });
  if (!tokenRes.ok) return NextResponse.json({ error: "Google token exchange failed." }, { status: 502 });
  const tokens = await tokenRes.json();
  const me = await (await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  })).json();

  let user = await dbGet<{ id: number; email: string; name: string; is_pro: number }>(
    "SELECT * FROM users WHERE email=?", [String(me.email).toLowerCase()]
  );
  if (!user) {
    const r = await dbRun("INSERT INTO users(email, name, provider) VALUES (?,?, 'google')", [me.email.toLowerCase(), me.name ?? ""]);
    user = { id: Number(r.lastInsertRowid), email: me.email.toLowerCase(), name: me.name ?? "", is_pro: 0 };
  }
  const token = signSession({ id: user.id, email: user.email, name: user.name, is_pro: !!user.is_pro });
  await setSessionCookie(token);
  return NextResponse.redirect(new URL("/dashboard", process.env.APP_URL ?? "http://localhost:3000"));
}
