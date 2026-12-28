// Bot templates: deliberately INCOMPLETE. Each one stops before the risky
// part (real order execution) and forces the reader to finish it themselves.
// Labeled as templates, not working bots. No API keys, no real trading.

export const TEMPLATES: { id: string; title: string; level: string; language: string; code: string; gaps: string[] }[] = [
  {
    id: "price-fetcher",
    title: "Template: fetch a live price (safe, read-only)",
    level: "Beginner",
    language: "Python",
    code: `"""TEMPLATE — read-only price fetcher. No trading, no keys.

This one is safe to run as-is because it only READS public data.
Use it to learn: where prices come from, how JSON works, error handling.
"""
import requests

URL = "https://api.exchange.coinbase.com/products/BTC-USD/ticker"

def main():
    try:
        r = requests.get(URL, timeout=10)
        r.raise_for_status()
        data = r.json()
        print(f"BTC/USD = {data['price']}  (bid {data['bid']} / ask {data['ask']})")
    except Exception as e:
        print(f"Price fetch failed: {e}")

if __name__ == "__main__":
    main()`,
    gaps: ["None — this template is intentionally complete and read-only."],
  },
  {
    id: "dca-bot",
    title: "Template: DCA scheduler (STOPPED before placing orders)",
    level: "Beginner",
    language: "Python",
    code: `"""TEMPLATE ONLY — NOT a working bot.

This deliberately stops BEFORE placing any order. You must:
  1. Read the whole file and explain each section back to yourself.
  2. Decide how you'll get a price (public API, no key needed).
  3. Decide how you'll place an order (exchange API, trading-only key).
  4. Add error handling, logging, and a paper-trading mode first.

Running this as-is does nothing harmful. Finishing it carelessly can lose money.
"""
import time

AMOUNT_USD = 50          # TODO: your fixed amount
INTERVAL_SECONDS = 7 * 24 * 60 * 60  # TODO: your schedule (weekly here)

def get_price():
    # TODO: fetch a real price from a public endpoint (no API key needed).
    #       See the price-fetcher template. Return a float.
    raise NotImplementedError("You write this part — read the price-fetcher template first.")

def should_buy():
    # TODO: decide your rule. DCA buys on schedule, so this returns True,
    #       but only after you've checked: enough cash? not already mid-trade?
    raise NotImplementedError("You write this part.")

def place_buy(amount_usd, price):
    # TODO: STOP. Do not implement this until you have:
    #   - read your exchange's API docs for placing orders
    #   - a trading-ONLY API key (never withdrawal permission)
    #   - tested the exact same call in paper / sandbox mode first
    raise NotImplementedError("Intentionally left blank — this is the part that moves real money.")

def main():
    while True:
        price = get_price()
        if should_buy():
            place_buy(AMOUNT_USD, price)  # never runs until YOU finish it
        time.sleep(INTERVAL_SECONDS)

if __name__ == "__main__":
    main()`,
    gaps: ["get_price() — fetch a real price", "should_buy() — your checks", "place_buy() — order execution (sandbox first)"],
  },
  {
    id: "rsi-bot",
    title: "Template: RSI signal skeleton (indicators only)",
    level: "Intermediate",
    language: "Python",
    code: `"""TEMPLATE ONLY — computes an RSI signal and prints it. No orders.

RSI (Relative Strength Index) measures how stretched recent price moves are.
Below 30 = oversold, above 70 = overbought. This template shows the MATH.
It does not trade. Deciding what to DO with a signal is your job.
"""
def rsi(closes, period=14):
    # TODO: implement RSI from a list of closing prices.
    # Hint: average gain vs average loss over the last period closes.
    # See: https://www.investopedia.com/terms/r/rsi.asp
    raise NotImplementedError("You write this part.")

def signal(rsi_value):
    if rsi_value < 30:
        return "OVERSOLD — historically a buy signal (not advice)"
    if rsi_value > 70:
        return "OVERBOUGHT — historically a sell signal (not advice)"
    return "NEUTRAL"

if __name__ == "__main__":
    # TODO: fetch real candles (OHLCV) from an exchange API, compute RSI,
    #       print the signal. Still no orders — that's a separate decision.
    print("Fetch candles, call rsi(), then print(signal(...))")`,
    gaps: ["rsi() — the indicator math", "candle fetching", "what to do on a signal (paper first)"],
  },
];
