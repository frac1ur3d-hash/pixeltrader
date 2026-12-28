import { NextResponse } from "next/server";
import { dbGet, dbRun } from "@/lib/db";
import { hashPassword, signSession, setSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { email, name, password } = await req.json().catch(() => ({}));
  if (!email || !password || password.length < 8) {
    return NextResponse.json({ error: "Email and a password of at least 8 characters are required." }, { status: 400 });
  }
  const existing = await dbGet("SELECT id FROM users WHERE email=?", [email.toLowerCase()]);
  if (existing) return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });
  const r = await dbRun("INSERT INTO users(email, name, password_hash, provider) VALUES (?,?,?, 'email')", [email.toLowerCase(), name ?? "", hashPassword(password)]);
  const token = signSession({ id: Number(r.lastInsertRowid), email: email.toLowerCase(), name: name ?? "", is_pro: false });
  await setSessionCookie(token);
  return NextResponse.json({ ok: true });
}
