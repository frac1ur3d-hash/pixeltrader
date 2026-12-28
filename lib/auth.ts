import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  is_pro: boolean;
}

const SECRET = process.env.AUTH_SECRET ?? "dev-only-change-me";
export const SESSION_COOKIE = "pt_session";

export function hashPassword(pw: string): string {
  return bcrypt.hashSync(pw, 10);
}
export function verifyPassword(pw: string, hash: string): boolean {
  return bcrypt.compareSync(pw, hash);
}

export function signSession(u: SessionUser): string {
  return jwt.sign(
    { id: u.id, email: u.email, name: u.name, is_pro: u.is_pro },
    SECRET,
    { expiresIn: "30d" }
  );
}

export function verifySession(token: string): SessionUser | null {
  try {
    const d = jwt.verify(token, SECRET) as SessionUser;
    return d;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return token ? verifySession(token) : null;
}

export async function setSessionCookie(token: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export function awardXp(userId: number, amount: number, questId: string | null) {
  // Lazy import avoids a cycle; only called from server handlers.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { getDb } = require("./db") as { getDb: typeof import("./db").getDb };
  const db = getDb();
  if (questId) {
    const done = db.prepare("SELECT 1 FROM quests_done WHERE user_id=? AND quest_id=?").get(userId, questId);
    if (done) return; // quest already completed — no double-dipping
    db.prepare("INSERT OR IGNORE INTO quests_done(user_id, quest_id) VALUES (?,?)").run(userId, questId);
  }
  db.prepare("UPDATE users SET xp = xp + ? WHERE id = ?").run(amount, userId);
}
