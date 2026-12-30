// Google OAuth via the authorization-code flow, implemented directly against
// Google's endpoints (no extra SDK). Requires GOOGLE_CLIENT_ID / _SECRET.
// If they are not configured, the button shows a clear "not configured" state
// instead of a dead link.
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET() {
  const id = process.env.GOOGLE_CLIENT_ID;
  if (!id) return NextResponse.json({ error: "Google sign-in is not configured on this server." }, { status: 503 });
  const state = Math.random().toString(36).slice(2);
  const store = await cookies();
  // Secure + Lax: the cookie must survive the top-level GET back from
  // Google and be sent on the return trip. Without Secure/SameSite,
  // Brave Shields (and other strict browsers) drop it and the callback
  // sees a missing state and rejects a valid sign-in.
  store.set("oauth_state", state, { httpOnly: true, maxAge: 600, path: "/", secure: true, sameSite: "lax" });
  const params = new URLSearchParams({
    client_id: id,
    redirect_uri: `${process.env.APP_URL ?? "http://localhost:3000"}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    access_type: "online",
  });
  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
}
