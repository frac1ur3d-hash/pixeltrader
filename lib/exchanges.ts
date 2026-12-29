// Unified live quotes from keyless public exchange APIs.
// Every venue is fetched independently and failures are isolated — one
// venue being down never blanks the others, and no mock price is ever
// substituted. All reads are public tickers (no keys, no auth).
// Each venue's JSON is parsed once at the boundary with a named zod
// schema; downstream code consumes the typed output only.

import { z } from "zod";

export interface Quote {
  exchange: string;      // display name
  id: string;            // stable key
  pair: string;          // exchange's own pair label
  price: number;
  bid: number | null;
  ask: number | null;
  high24h: number | null;
  low24h: number | null;
  change24hPct: number | null;
  volume24h: number | null; // quote currency (USD) when the venue reports it
  updated: string;       // ISO timestamp from the venue when available
}

export interface CoinMapping {
  cgId: string;          // CoinGecko id (for history)
  symbol: string;        // BTC, ETH...
  coinbase: string;      // BTC-USD
  kraken: string;        // XXBTZUSD
  binanceUs: string;     // BTCUSD
  bitstamp: string;      // btcusd
  gemini: string;        // btcusd
}

export const COIN_MAPPINGS: CoinMapping[] = [
  { cgId: "bitcoin", symbol: "BTC", coinbase: "BTC-USD", kraken: "XXBTZUSD", binanceUs: "BTCUSD", bitstamp: "btcusd", gemini: "btcusd" },
  { cgId: "ethereum", symbol: "ETH", coinbase: "ETH-USD", kraken: "XETHZUSD", binanceUs: "ETHUSD", bitstamp: "ethusd", gemini: "ethusd" },
  { cgId: "solana", symbol: "SOL", coinbase: "SOL-USD", kraken: "SOLUSD", binanceUs: "SOLUSD", bitstamp: "solusd", gemini: "solusd" },
  { cgId: "ripple", symbol: "XRP", coinbase: "XRP-USD", kraken: "XXRPZUSD", binanceUs: "XRPUSD", bitstamp: "xrpusd", gemini: "xrpusd" },
  { cgId: "binancecoin", symbol: "BNB", coinbase: "BNB-USD", kraken: "BNBUSDT", binanceUs: "BNBUSDT", bitstamp: "bnbusd", gemini: "bnb_usd" },
  { cgId: "cardano", symbol: "ADA", coinbase: "ADA-USD", kraken: "ADAUSD", binanceUs: "ADAUSD", bitstamp: "adausd", gemini: "ada_usd" },
  { cgId: "dogecoin", symbol: "DOGE", coinbase: "DOGE-USD", kraken: "XDGZUSD", binanceUs: "DOGEUSD", bitstamp: "dogeusd", gemini: "doge_usd" },
  { cgId: "avalanche-2", symbol: "AVAX", coinbase: "AVAX-USD", kraken: "AVAXUSD", binanceUs: "AVAXUSD", bitstamp: "avaxusd", gemini: "avax_usd" },
  { cgId: "chainlink", symbol: "LINK", coinbase: "LINK-USD", kraken: "LINKUSD", binanceUs: "LINKUSD", bitstamp: "linkusd", gemini: "link_usd" },
  { cgId: "polkadot", symbol: "DOT", coinbase: "DOT-USD", kraken: "DOTUSD", binanceUs: "DOTUSD", bitstamp: "dotusd", gemini: "dot_usd" },
];

// Venues return numbers as strings; accept both at the boundary.
const numField = z.union([z.number(), z.string()]).transform((v) => {
  const n = typeof v === "string" ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
});

const CoinbaseTicker = z.looseObject({
  price: numField, bid: numField.optional().nullable(), ask: numField.optional().nullable(),
  time: z.string().optional(),
});
const CoinbaseStats = z.looseObject({
  open: numField.optional().nullable(), high: numField.optional().nullable(),
  low: numField.optional().nullable(), last: numField.optional().nullable(),
  volume: numField.optional().nullable(), volume_30day: numField.optional().nullable(),
});
const KrakenTicker = z.looseObject({
  result: z.record(z.string(), z.looseObject({
    a: z.array(z.string()), b: z.array(z.string()), c: z.array(z.string()),
    v: z.array(z.string()), p: z.array(z.string()), l: z.array(z.string()), h: z.array(z.string()),
    o: z.string(),
  })),
  err: z.array(z.string()),
});
const BinanceTicker = z.looseObject({
  lastPrice: numField, bidPrice: numField.optional().nullable(), askPrice: numField.optional().nullable(),
  highPrice: numField.optional().nullable(), lowPrice: numField.optional().nullable(),
  priceChangePercent: numField.optional().nullable(), quoteVolume: numField.optional().nullable(),
});
const BitstampTicker = z.looseObject({
  last: numField, bid: numField.optional().nullable(), ask: numField.optional().nullable(),
  high: numField.optional().nullable(), low: numField.optional().nullable(),
  percent_change_24: numField.optional().nullable(), volume: numField.optional().nullable(),
  timestamp: z.string().optional(),
});
const GeminiTicker = z.looseObject({
  last: numField, bid: numField.optional().nullable(), ask: numField.optional().nullable(),
  volume: z.looseObject({ USD: numField.optional().nullable(), timestamp: z.number().optional().nullable() }).optional().nullable(),
});

async function fetchJson(url: string, timeoutMs = 8000): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" }, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}

async function coinbase(m: CoinMapping): Promise<Quote | null> {
  const [tickerRaw, statsRaw] = await Promise.all([
    fetchJson(`https://api.exchange.coinbase.com/products/${m.coinbase}/ticker`),
    fetchJson(`https://api.exchange.coinbase.com/products/${m.coinbase}/stats`).catch(() => null),
  ]);
  const t = CoinbaseTicker.parse(tickerRaw);
  if (t.price === null) return null;
  const s = statsRaw ? CoinbaseStats.safeParse(statsRaw).data ?? null : null;
  const last = s?.last ?? t.price;
  return {
    exchange: "Coinbase", id: "coinbase", pair: m.coinbase,
    price: last, bid: t.bid ?? null, ask: t.ask ?? null,
    high24h: s?.high ?? null, low24h: s?.low ?? null,
    change24hPct: s?.open ? ((last - s.open) / s.open) * 100 : null,
    volume24h: s?.volume_30day ?? null,
    updated: t.time ?? new Date().toISOString(),
  };
}

async function kraken(m: CoinMapping): Promise<Quote | null> {
  const d = KrakenTicker.parse(await fetchJson(`https://api.kraken.com/0/public/Ticker?pair=${m.kraken}`));
  const k = Object.values(d.result)[0];
  if (!k) return null;
  const price = parseFloat(k.c[0] ?? "");
  if (!Number.isFinite(price)) return null;
  const open = parseFloat(k.o);
  return {
    exchange: "Kraken", id: "kraken", pair: m.kraken,
    price, bid: parseFloat(k.b[0] ?? ""), ask: parseFloat(k.a[0] ?? ""),
    high24h: parseFloat(k.h[1] ?? k.h[0] ?? ""), low24h: parseFloat(k.l[1] ?? k.l[0] ?? ""),
    change24hPct: Number.isFinite(open) && open ? ((price - open) / open) * 100 : null,
    volume24h: parseFloat(k.v[1] ?? ""), // Kraken reports base volume; marked as-is
    updated: new Date().toISOString(),
  };
}

async function binanceUs(m: CoinMapping): Promise<Quote | null> {
  const t = BinanceTicker.parse(await fetchJson(`https://api.binance.us/api/v3/ticker/24hr?symbol=${m.binanceUs}`));
  if (t.lastPrice === null) return null;
  return {
    exchange: "Binance US", id: "binance-us", pair: m.binanceUs,
    price: t.lastPrice, bid: t.bidPrice ?? null, ask: t.askPrice ?? null,
    high24h: t.highPrice ?? null, low24h: t.lowPrice ?? null,
    change24hPct: t.priceChangePercent ?? null,
    volume24h: t.quoteVolume ?? null, // USD volume
    updated: new Date().toISOString(),
  };
}

async function bitstamp(m: CoinMapping): Promise<Quote | null> {
  const t = BitstampTicker.parse(await fetchJson(`https://www.bitstamp.net/api/v2/ticker/${m.bitstamp}`));
  if (t.last === null) return null;
  return {
    exchange: "Bitstamp", id: "bitstamp", pair: m.bitstamp,
    price: t.last, bid: t.bid ?? null, ask: t.ask ?? null,
    high24h: t.high ?? null, low24h: t.low ?? null,
    change24hPct: t.percent_change_24 ?? null,
    volume24h: t.volume ?? null, // base volume; marked as-is
    updated: t.timestamp ? new Date(Number(t.timestamp) * 1000).toISOString() : new Date().toISOString(),
  };
}

async function gemini(m: CoinMapping): Promise<Quote | null> {
  const t = GeminiTicker.parse(await fetchJson(`https://api.gemini.com/v1/pubticker/${m.gemini}`));
  if (t.last === null) return null;
  const ts = t.volume?.timestamp;
  return {
    exchange: "Gemini", id: "gemini", pair: m.gemini,
    price: t.last, bid: t.bid ?? null, ask: t.ask ?? null,
    high24h: null, low24h: null, change24hPct: null,
    volume24h: t.volume?.USD ?? null, // USD volume
    updated: typeof ts === "number" ? new Date(ts).toISOString() : new Date().toISOString(),
  };
}

const FETCHERS: Record<string, (m: CoinMapping) => Promise<Quote | null>> = {
  coinbase, kraken, binanceUs, bitstamp, gemini,
};

export interface CoinQuotes {
  cgId: string;
  symbol: string;
  quotes: Quote[]; // only venues that answered
  bestBid: Quote | null;
  bestAsk: Quote | null;
  spreadUsd: number | null;
  updated: string;
}

export async function getCoinQuotes(cgId: string): Promise<CoinQuotes | null> {
  const m = COIN_MAPPINGS.find((x) => x.cgId === cgId);
  if (!m) return null;
  const results = await Promise.allSettled(Object.values(FETCHERS).map((f) => f(m)));
  const quotes = results
    .filter((r): r is PromiseFulfilledResult<Quote | null> => r.status === "fulfilled" && r.value !== null)
    .map((r) => r.value as Quote);
  if (!quotes.length) return null;
  const withBid = quotes.filter((q) => q.bid !== null);
  const withAsk = quotes.filter((q) => q.ask !== null);
  const bestBid = withBid.sort((a, b) => (b.bid ?? 0) - (a.bid ?? 0))[0] ?? null;
  const bestAsk = withAsk.sort((a, b) => (a.ask ?? Infinity) - (b.ask ?? Infinity))[0] ?? null;
  return {
    cgId: m.cgId, symbol: m.symbol, quotes,
    bestBid, bestAsk,
    // A negative spread means venues are crossed/stale relative to each
    // other — report no spread rather than a misleading negative number.
    spreadUsd: bestBid && bestAsk && bestAsk.ask! >= bestBid.bid! ? bestAsk.ask! - bestBid.bid! : null,
    updated: new Date().toISOString(),
  };
}

// Coinbase OHLC candles — the real history the backtester runs on.
// Returns chronological candles: { t (epoch seconds), o, h, l, c, v }.
export async function getCandles(cgId: string, granularity = 3600, limit = 168): Promise<{ t: number; o: number; h: number; l: number; c: number; v: number }[]> {
  const m = COIN_MAPPINGS.find((x) => x.cgId === cgId);
  if (!m) return [];
  const now = Math.floor(Date.now() / 1000);
  const start = now - granularity * limit;
  const raw = await fetchJson(
    `https://api.exchange.coinbase.com/products/${m.coinbase}/candles?granularity=${granularity}&start=${start}&end=${now}`
  );
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((row): row is number[] => Array.isArray(row) && row.length >= 6 && row.every((x) => typeof x === "number"))
    .map(([t, low, high, open, close, volume]) => ({ t, o: open, h: high, l: low, c: close, v: volume }))
    .sort((a, b) => a.t - b.t);
}
