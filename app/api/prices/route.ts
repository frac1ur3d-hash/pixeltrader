import { NextResponse } from "next/server";
import { getTopCoins } from "@/lib/markets";

export const dynamic = "force-dynamic";

export async function GET() {
  const coins = await getTopCoins(10);
  if (!coins.length) return NextResponse.json({ error: "feed unavailable" }, { status: 503 });
  return NextResponse.json({ coins, updated: new Date().toISOString() });
}
