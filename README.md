# PixelTrader

Learn crypto, paper-trade it, beat the leaderboard. Educational only — **no real money, ever.**

## What's in it
- **Markets** — live top-10 coins (CoinGecko), 30s refresh, real prices only.
- **Paper Trading** — pick a starting amount ($100–$1M), 24h / 7d / infinite challenges, Global or US leaderboard. Trades execute at live CoinGecko prices.
- **Exchanges** — US beginner guide: fees, US availability, pros/cons. No affiliate links.
- **Learn + Bots** — 5 lessons + deliberately incomplete bot templates (Python). They stop before order execution on purpose.
- **Strategies (Pro)** — DCA, Grid, RSI, EMA playbooks with per-exchange setup, explained plainly.
- **Stocks** — a *screening* tool (observable facts only — not predictions).
- **Accounts** — email/password + Google OAuth, XP quests, digital badges.

## Run it
```bash
npm install
cp .env.example .env.local   # fill in only what you have; app works without keys
npm run dev                  # http://localhost:3000
```

## Pro / Stripe
Paper trading is free. Pro ($5/mo, test mode by default) unlocks strategies, watchlists, alerts.
Set `STRIPE_SECRET_KEY` + `STRIPE_PRO_PRICE_ID`, then `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

## Stack
Next.js 16 (App Router), TypeScript, Tailwind v4, SQLite (better-sqlite3). Data: CoinGecko, Coinbase Exchange, Yahoo Finance — all free, no keys required for core pages.

## Disclaimers
Educational only. Not financial advice. Bot templates are teaching aids, not working bots. Paper trading uses fake money.
