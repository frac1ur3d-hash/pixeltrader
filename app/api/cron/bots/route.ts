import { NextResponse } from "next/server";
import { runBotsOnce } from "@/lib/bot-runner";

// Protected cron entry point. Vercel Cron sends
// Authorization: Bearer <CRON_SECRET>. GitHub Actions sends the same
// header with the secret stored as a repo secret. Manual calls need
// the secret too — never an open endpoint.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET not configured." }, { status: 503 });
  }
  const auth = req.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const result = await runBotsOnce();
  return NextResponse.json({ ok: true, ...result, at: new Date().toISOString() });
}
