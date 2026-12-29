import { createClient, type Client } from "@libsql/client";
import fs from "node:fs";

// Hosted SQLite via Turso (libSQL) — same SQL as better-sqlite3, but works on
// serverless platforms. Locally, TURSO_* are unset and we fall back to a
// file: database so `npm run dev` needs no cloud account.
let client: Client | null = null;
let schemaReady = false;

function getDb(): Client {
  if (client) return client;
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) fs.mkdirSync(`${process.cwd()}/data`, { recursive: true }); // libsql won't create dirs
  client = createClient({
    url: url ?? `file:${process.cwd()}/data/pixeltrader.db`,
    authToken: process.env.TURSO_AUTH_TOKEN,
  });
  return client;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  password_hash TEXT,
  provider TEXT NOT NULL DEFAULT 'email',
  is_pro INTEGER NOT NULL DEFAULT 0,
  xp INTEGER NOT NULL DEFAULT 0,
  badges TEXT NOT NULL DEFAULT '[]',
  wallet_address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS paper_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  name TEXT NOT NULL,
  start_balance REAL NOT NULL,
  cash REAL NOT NULL,
  mode TEXT NOT NULL DEFAULT 'infinite',
  scope TEXT NOT NULL DEFAULT 'global',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  ends_at TEXT
);
CREATE TABLE IF NOT EXISTS paper_trades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER NOT NULL REFERENCES paper_accounts(id),
  symbol TEXT NOT NULL,
  coin_id TEXT NOT NULL,
  side TEXT NOT NULL,
  amount_usd REAL NOT NULL,
  qty REAL NOT NULL,
  price_usd REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS watchlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  coin_id TEXT NOT NULL,
  UNIQUE(user_id, coin_id)
);
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  coin_id TEXT NOT NULL,
  condition TEXT NOT NULL,
  threshold REAL NOT NULL,
  triggered INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS quests_done (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  quest_id TEXT NOT NULL,
  UNIQUE(user_id, quest_id)
);
CREATE TABLE IF NOT EXISTS strategies (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  config TEXT NOT NULL,
  running INTEGER NOT NULL DEFAULT 0,
  account_id INTEGER,
  -- Server-side runtime state: entry price, safety orders used, last
  -- decision, peak equity for drawdown. Persisted so a serverless
  -- instance restart never loses a position's history.
  state TEXT NOT NULL DEFAULT '{}',
  -- Claimed by the cron runner so overlapping invocations can't
  -- double-trade. NULL when free.
  last_tick_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS bot_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  strategy_id TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id),
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);`;

export async function ensureSchema(): Promise<void> {
  if (schemaReady) return;
  await getDb().executeMultiple(SCHEMA);
  // Migrations for existing deployments: add columns that didn't exist
  // when the table was first created. Idempotent — errors are ignored.
  const db = getDb();
  for (const sql of [
    "ALTER TABLE users ADD COLUMN wallet_address TEXT",
    "ALTER TABLE strategies ADD COLUMN account_id INTEGER",
    "ALTER TABLE strategies ADD COLUMN state TEXT NOT NULL DEFAULT '{}'",
    "ALTER TABLE strategies ADD COLUMN last_tick_at TEXT",
  ]) {
    try { await db.execute(sql); } catch { /* already exists */ }
  }
  schemaReady = true;
}

// Thin helpers over the async client. All callers must await these.
export async function dbGet<T>(sql: string, args: unknown[] = []): Promise<T | undefined> {
  await ensureSchema();
  const r = await getDb().execute({ sql, args: args as never[] });
  return r.rows[0] as T | undefined;
}
export async function dbAll<T>(sql: string, args: unknown[] = []): Promise<T[]> {
  await ensureSchema();
  const r = await getDb().execute({ sql, args: args as never[] });
  return r.rows as unknown as T[];
}
export async function dbRun(sql: string, args: unknown[] = []): Promise<{ lastInsertRowid: number; rowsAffected: number }> {
  await ensureSchema();
  const r = await getDb().execute({ sql, args: args as never[] });
  // libsql returns BigInt rowids; coerce so callers can put ids in JWTs/JSON.
  return { lastInsertRowid: Number(r.lastInsertRowid ?? 0), rowsAffected: Number(r.rowsAffected ?? 0) };
}
