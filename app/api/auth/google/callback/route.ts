import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { signSession, setSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const store = await cookies();
  if (!code || state !== store.get("oauth_state")?.value) {
    return NextResponse.json({ error: "Bad OAuth state." }, { status: 400 });
  }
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

  const db = getDb();
  let user = db.prepare("SELECT * FROM users WHERE email=?").get(String(me.email).toLowerCase()) as
    | { id: number; email: string; name: string; is_pro: number }
    | undefined;
  if (!user) {
    const r = db.prepare("INSERT INTO users(email, name, provider) VALUES (?,?, 'google')").run(me.email.toLowerCase(), me.name ?? "");
    user = { id: r.lastInsertRowid as number, email: me.email.toLowerCase(), name: me.name ?? "", is_pro: 0 };
  }
  const token = signSession({ id: user.id, email: user.email, name: user.name, is_pro: !!user.is_pro });
  await setSessionCookie(token);
  return NextResponse.redirect(new URL("/dashboard", process.env.APP_URL ?? "http://localhost:3000"));
}
