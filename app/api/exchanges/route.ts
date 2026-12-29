import { NextResponse } from "next/server";
import { COIN_MAPPINGS, getCoinQuotes, type CoinQuotes } from "@/lib/exchanges";

export const dynamic = "force-dynamic";

// Cross-exchange snapshot for every mapped coin. One bad venue never
// blanks the response — the client renders what answered.
export async function GET() {
  const results = await Promise.allSettled(COIN_MAPPINGS.map((m) => getCoinQuotes(m.cgId)));
  const coins: CoinQuotes[] = [];
  for (const r of results) {
    if (r.status === "fulfilled" && r.value !== null) coins.push(r.value);
  }
  if (!coins.length) return NextResponse.json({ error: "All exchange feeds unavailable" }, { status: 503 });
  return NextResponse.json({ coins, updated: new Date().toISOString() });
}
