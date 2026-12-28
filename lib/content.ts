// Public exchange directory + guide content. Facts as of build time;
// fees/availability change — every entry says so. No affiliate links yet
// (user asked for free + educational; add links only with disclosure).
export interface Exchange {
  id: string;
  name: string;
  country: string;
  usAvailable: boolean;
  makerFee: string;
  takerFee: string;
  bestFor: string;
  watchOut: string;
  signupUrl: string;
  apiDocs: string;
}

export const EXCHANGES: Exchange[] = [
  {
    id: "coinbase",
    name: "Coinbase",
    country: "United States",
    usAvailable: true,
    makerFee: "0.10%–0.60% (tiered)",
    takerFee: "0.10%–0.60% (tiered)",
    bestFor: "First-time US buyers; simple, regulated, card + bank funding.",
    watchOut: "Fees are above the cheapest venues; Advanced Trade is the low-fee product.",
    signupUrl: "https://www.coinbase.com/",
    apiDocs: "https://docs.cloud.coinbase.com/",
  },
  {
    id: "kraken",
    name: "Kraken",
    country: "US / EU",
    usAvailable: true,
    makerFee: "0.10%–0.16%",
    takerFee: "0.16%–0.26%",
    bestFor: "Long-term holding; strong security history; spot + futures.",
    watchOut: "UI can feel dated; US and EU accounts are separate systems.",
    signupUrl: "https://www.kraken.com/",
    apiDocs: "https://docs.kraken.com/",
  },
  {
    id: "binance-us",
    name: "Binance US",
    country: "United States",
    usAvailable: true,
    makerFee: "0.10%",
    takerFee: "0.10%",
    bestFor: "US users who want Binance's deep liquidity on a US-regulated venue.",
    watchOut: "Smaller coin selection than global Binance; geo-restrictions apply.",
    signupUrl: "https://www.binance.com/en-us",
    apiDocs: "https://github.com/binance/binance-connector-node",
  },
  {
    id: "coinbase-advanced",
    name: "Coinbase Advanced Trade",
    country: "United States",
    usAvailable: true,
    makerFee: "0.00%–0.40%",
    takerFee: "0.05%–0.50%",
    bestFor: "Charting, limit/stop orders, low fees for active traders.",
    watchOut: "Separate app from simple Coinbase; same account, different experience.",
    signupUrl: "https://www.coinbase.com/advanced-trade",
    apiDocs: "https://docs.cloud.coinbase.com/",
  },
  {
    id: "gemini",
    name: "Gemini",
    country: "United States",
    usAvailable: true,
    makerFee: "0.00%–0.35%",
    takerFee: "0.05%–0.35%",
    bestFor: "Regulated, institution-grade; good for beginners who want oversight.",
    watchOut: "Fewer altcoins; fee schedule is tiered by 30-day volume.",
    signupUrl: "https://www.gemini.com/",
    apiDocs: "https://docs.gemini.com/",
  },
  {
    id: "okx",
    name: "OKX",
    country: "Global (not US)",
    usAvailable: false,
    makerFee: "0.08%–0.10%",
    takerFee: "0.10%–0.12%",
    bestFor: "Global users outside the US; deep API docs, lots of coins.",
    watchOut: "Not available to US customers. Verify your region's rules first.",
    signupUrl: "https://www.okx.com/",
    apiDocs: "https://www.okx.com/docs-v5/en/",
  },
];

export const BOT_LESSONS = [
  {
    id: "lesson-1",
    title: "1. What a trading bot actually is",
    level: "Beginner",
    minutes: 8,
    body: `A trading bot is a program that follows rules you wrote: "if price drops 5% from its 24h high, buy $50; if it rises 10% after that, sell." Nothing more magical than that.

Three pieces, always:
1. **Price feed** — the bot needs live prices (Coinbase, Kraken, CoinGecko).
2. **Decision rule** — a strategy: a simple if/then on price, or indicators like RSI / moving averages.
3. **Order execution** — an exchange API key that lets the bot place orders.

Risk rule that matters most: use **API keys with trading permission only, never withdrawal permission**. If the bot gets hacked or buggy, it can lose money but it cannot empty your wallet.`,
  },
  {
    id: "lesson-2",
    title: "2. Paper trading first — always",
    level: "Beginner",
    minutes: 10,
    body: `Paper trading means fake money, real prices. You build the same bot, point it at a simulator, and watch whether your rules actually make money over weeks — not hours.

Why beginners skip it and lose money: a strategy that looks good over one good day often loses over a month. Paper trading also catches bugs (buying twice, negative balances, crashing on weekends) before real funds are involved.

On PixelTrader: pick a starting amount, pick a challenge (24h / 7d / infinite), and trade against live prices. The leaderboard is bragging rights only — no real money anywhere on this site.`,
  },
  {
    id: "lesson-3",
    title: "3. Read code before you run it",
    level: "Beginner",
    minutes: 6,
    body: `Every template on this site is deliberately incomplete — missing pieces, TODO markers, and guard rails that refuse to run. That is intentional: if you cannot explain what each line does, you do not understand your bot yet, and running it is how people lose money.

Before any template: read the whole file top to bottom. Find the price fetch, the decision, the order call, and the error handling. If you cannot point at each one and say what it does, keep reading.`,
  },
  {
    id: "lesson-4",
    title: "4. Strategies, in plain English",
    level: "Intermediate",
    minutes: 12,
    body: `**DCA (dollar-cost averaging):** buy the same amount on a schedule regardless of price. Boring, simple, hard to do badly. Good first strategy.

**Grid:** place buy orders at descending prices and sell orders at ascending ones between two bounds. Works in sideways markets; bleeds in a strong trend.

**RSI / momentum:** buy when an indicator says "oversold", sell when "overbought". Works sometimes; whipsaws a lot.

**Mean reversion vs trend-following:** mean reversion bets prices return to average; trend-following bets they keep going. Picking the wrong one for the market regime is the #1 beginner mistake.

Every strategy on this site is labeled with what it needs and what breaks it. There is no strategy that always wins.`,
  },
  {
    id: "lesson-5",
    title: "5. Security: keys, permissions, and the 2FA rule",
    level: "Beginner",
    minutes: 7,
    body: `Your exchange API keys are like a credit card + PIN. Treat them that way:
- Trading-only keys. Never enable withdrawals.
- Whitelist the server IP that runs the bot.
- 2FA on the exchange account, separate from the bot.
- Never paste your keys into a chat, screenshot, or "free signal" group. Ever.
- Keep the bot on a machine you control; never run random code from the internet with real keys attached.

If someone tells you a bot will make you money without you understanding it, that is the scam.`,
  },
];

// Strategies are educational explainers, not copy-paste bots. Each one lists
// the parts a real implementation needs — the user has to fill them in.
export const STRATEGIES = [
  {
    id: "dca",
    name: "Dollar-Cost Averaging (DCA)",
    level: "Beginner",
    exchangeSetup:
      "Works on any exchange with recurring buy or scheduled orders. Coinbase: Recurring Buy. Kraken: no native scheduler — use a bot that calls the buy endpoint on a timer.",
    howItWorks:
      "You commit to buying a fixed dollar amount on a fixed schedule (e.g. $50 of BTC every Friday). High prices buy fewer coins, low prices buy more — automatically averaging your cost.",
    whyItWorks:
      "Removes emotion and timing. You never need to 'predict' the bottom; the schedule handles it. Over years, buying through both dips and peaks tends to average out volatility.",
    tenYearOld:
      "It's like buying allowance money of candy every week no matter the price — sometimes you get a lot, sometimes a little, but you never panic-buy or panic-sell.",
    parts: ["Schedule timer", "Fixed USD amount", "Buy order (market)", "Balance check before each buy"],
    breaksWhen: "When you abandon the schedule during a crash and stop buying — the whole point is consistency.",
  },
  {
    id: "grid",
    name: "Grid Trading",
    level: "Intermediate",
    exchangeSetup:
      "Needs an exchange that supports many open limit orders or a bot that manages them (e.g. Binance, OKX, Kraken API). Coinbase Advanced supports limit orders; a bot manages the grid.",
    howItWorks:
      "Pick a price range (e.g. $40,000–$48,000) and split it into N levels. Place buy orders below current price and sell orders above. Every level that fills earns the spread between levels.",
    whyItWorks:
      "In a sideways market, prices bounce between your levels and each round trip captures a small profit. It manufactures small wins from range-bound movement.",
    tenYearOld:
      "Like putting nets at every height on a flagpole — the ball keeps hitting nets and you collect a coin each time it bounces.",
    parts: ["Upper/lower price bounds", "Level spacing", "Position sizing per level", "Re-centering logic when price breaks out"],
    breaksWhen: "A strong trend walks straight through your range — you end up holding a bag at the bottom and no sells above. Always set stop conditions.",
  },
  {
    id: "rsi-mean-reversion",
    name: "RSI Mean Reversion",
    level: "Intermediate",
    exchangeSetup:
      "Needs a price history feed (candles) and an RSI calculation. Any exchange API with OHLCV candles works; the math is exchange-agnostic.",
    howItWorks:
      "RSI measures how 'stretched' recent moves are (0–100). Buy when RSI falls below 30 (oversold), sell when it rises above 70 (overbought).",
    whyItWorks:
      "Short-term price moves often overreact. After a sharp dip, buyers often return quickly — the strategy bets the dip was overdone.",
    tenYearOld:
      "Like a rubber band: stretch it too far and it snaps back. The trick is knowing when it's actually stretched vs. about to stretch further.",
    parts: ["Candle history (e.g. 15m × 14 periods)", "RSI calculation", "Buy/sell thresholds", "Max-hold / stop-loss"],
    breaksWhen: "Trending markets: RSI can stay 'oversold' for days while price keeps falling. Add a trend filter or a hard stop.",
  },
  {
    id: "ema-crossover",
    name: "EMA Crossover (Trend Following)",
    level: "Intermediate",
    exchangeSetup:
      "Any exchange with candle history. Fast EMA (e.g. 9) crosses above slow EMA (e.g. 21) = buy signal; cross below = sell signal.",
    howItWorks:
      "Two moving averages of price. When the fast one crosses above the slow one, momentum is turning up; below, turning down.",
    whyItWorks:
      "Trends persist more often than they reverse instantly. Catching the start of a move, not the middle, is the whole game.",
    tenYearOld:
      "Like two runners: when the speedy one passes the slow one going uphill, the crowd usually keeps running that way for a while.",
    parts: ["Two EMA windows", "Candle feed", "Cross detection (not just level)", "Position sizing + trailing stop"],
    breaksWhen: "Sideways chop: the lines cross constantly and you bleed fees on false signals. Needs a minimum move filter.",
  },
];
