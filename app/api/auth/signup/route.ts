import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword, signSession, setSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { email, name, password } = await req.json().catch(() => ({}));
  if (!email || !password || password.length < 8) {
    return NextResponse.json({ error: "Email and a password of at least 8 characters are required." }, { status: 400 });
  }
  const db = getDb();
  const existing = db.prepare("SELECT id FROM users WHERE email=?").get(email.toLowerCase());
  if (existing) return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });
  const r = db
    .prepare("INSERT INTO users(email, name, password_hash, provider) VALUES (?,?,?, 'email')")
    .run(email.toLowerCase(), name ?? "", hashPassword(password));
  const token = signSession({ id: r.lastInsertRowid as number, email: email.toLowerCase(), name: name ?? "", is_pro: false });
  await setSessionCookie(token);
  return NextResponse.json({ ok: true });
}
