import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { verifyPassword, signSession, setSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { email, password } = await req.json().catch(() => ({}));
  const user = getDb()
    .prepare("SELECT * FROM users WHERE email=?")
    .get((email ?? "").toLowerCase()) as
    | { id: number; email: string; name: string; password_hash: string | null; is_pro: number }
    | undefined;
  if (!user || !user.password_hash || !verifyPassword(password ?? "", user.password_hash)) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }
  const token = signSession({ id: user.id, email: user.email, name: user.name, is_pro: !!user.is_pro });
  await setSessionCookie(token);
  return NextResponse.json({ ok: true });
}
