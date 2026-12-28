import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

// Single SQLite file, server-side only. Schema is idempotent so every
// deployment starts clean. Never expose this module to client components.
const DB_PATH = path.join(process.cwd(), "data", "pixeltrader.db");

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      password_hash TEXT,
      provider TEXT NOT NULL DEFAULT 'email',
      is_pro INTEGER NOT NULL DEFAULT 0,
      xp INTEGER NOT NULL DEFAULT 0,
      badges TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS paper_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      name TEXT NOT NULL,
      start_balance REAL NOT NULL,
      cash REAL NOT NULL,
      mode TEXT NOT NULL DEFAULT 'infinite',   -- '24h' | '7d' | 'infinite'
      scope TEXT NOT NULL DEFAULT 'global',   -- 'global' | 'us'
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      ends_at TEXT
    );
    CREATE TABLE IF NOT EXISTS paper_trades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES paper_accounts(id),
      symbol TEXT NOT NULL,
      coin_id TEXT NOT NULL,
      side TEXT NOT NULL, -- 'buy' | 'sell'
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
      condition TEXT NOT NULL, -- 'above' | 'below'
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
  `);
  return db;
}
