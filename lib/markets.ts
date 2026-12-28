// Server-side market data. Real feeds only — no mock prices anywhere.
// Crypto: CoinGecko (top coins, history) + Coinbase Exchange (live ticker).
// Stocks: Yahoo Finance chart API (no key). All calls are cached via Next's
// data cache so the home page renders fast; fallbacks are explicit, never fake.

export interface Coin {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  market_cap_rank: number;
  total_volume: number;
  price_change_percentage_24h: number;
  sparkline: number[];
}

export interface Ticker {
  symbol: string;
  price: number;
  bid: number;
  ask: number;
  volume: number;
  time: string;
}

export interface StockQuote {
  symbol: string;
  price: number;
  dayChange: number;
  dayChangePct: number;
  prevClose: number;
  marketCap: number | null;
  name: string | null;
}

const CG = "https://api.coingecko.com/api/v3";

export async function getTopCoins(limit = 10): Promise<Coin[]> {
  try {
    const res = await fetch(
      `${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=${limit}&page=1&sparkline=true&price_change_percentage=24h`,
      { next: { revalidate: 60 }, headers: { Accept: "application/json" } }
    );
    if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
    return (await res.json()) as Coin[];
  } catch {
    return [];
  }
}

export async function getCoinHistory(id: string, days = 30): Promise<{ t: number; p: number }[]> {
  const res = await fetch(`${CG}/coins/${id}/market_chart?vs_currency=usd&days=${days}`, {
    next: { revalidate: 3600 },
  });
  if (!res.ok) return [];
  const d = await res.json();
  const prices: [number, number][] = d.prices ?? [];
  return prices.map(([t, p]) => ({ t, p }));
}

export async function getTicker(product: string): Promise<Ticker | null> {
  try {
    const res = await fetch(`https://api.exchange.coinbase.com/products/${product}/ticker`, {
      next: { revalidate: 15 },
    });
    if (!res.ok) return null;
    const d = await res.json();
    return {
      symbol: product,
      price: parseFloat(d.price),
      bid: parseFloat(d.bid),
      ask: parseFloat(d.ask),
      volume: parseFloat(d.volume),
      time: d.time,
    };
  } catch {
    return null;
  }
}

export async function getStock(symbol: string): Promise<StockQuote | null> {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=5m`,
      { next: { revalidate: 120 } }
    );
    if (!res.ok) return null;
    const d = await res.json();
    const r = d?.chart?.result?.[0];
    if (!r) return null;
    const price: number = r.meta.regularMarketPrice;
    const prev: number = r.meta.chartPreviousClose ?? r.meta.previousClose;
    return {
      symbol,
      price,
      dayChange: price - prev,
      dayChangePct: prev ? ((price - prev) / prev) * 100 : 0,
      prevClose: prev,
      marketCap: r.meta.marketCap ?? null,
      name: r.meta.longName ?? r.meta.shortName ?? null,
    };
  } catch {
    return null;
  }
}

// Screening criteria — DATA, not predictions. A stock "scores" on plain
// observable facts (momentum, volume, size). The UI labels this explicitly.
export async function screenStocks(symbols: string[]): Promise<StockQuote[]> {
  const rows = await Promise.all(symbols.map(getStock));
  return rows
    .filter((r): r is StockQuote => r !== null)
    .sort((a, b) => b.dayChangePct - a.dayChangePct);
}
