import { NextResponse } from "next/server";
import { dbGet } from "@/lib/db";
import { verifyPassword, signSession, setSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { email, password } = await req.json().catch(() => ({}));
  const user = await dbGet<{ id: number; email: string; name: string; password_hash: string | null; is_pro: number }>(
    "SELECT * FROM users WHERE email=?", [(email ?? "").toLowerCase()]
  );
  if (!user || !user.password_hash || !verifyPassword(password ?? "", user.password_hash)) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }
  const token = signSession({ id: user.id, email: user.email, name: user.name, is_pro: !!user.is_pro });
  await setSessionCookie(token);
  return NextResponse.json({ ok: true });
}
