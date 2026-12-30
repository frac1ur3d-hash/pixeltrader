// Google OAuth via the authorization-code flow, implemented directly against
// Google's endpoints (no extra SDK). Requires GOOGLE_CLIENT_ID / _SECRET.
// If they are not configured, the button shows a clear "not configured" state
// instead of a dead link.
import { NextResponse } from "next/server";
import { createOAuthState } from "@/lib/oauth-state";

export async function GET() {
  const id = process.env.GOOGLE_CLIENT_ID;
  if (!id) return NextResponse.json({ error: "Google sign-in is not configured on this server." }, { status: 503 });
  // Stateless signed state — no cookie. Cookie-backed state was being
  // dropped by Brave Shields on the redirect back from Google.
  const state = createOAuthState();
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
