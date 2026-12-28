import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getDb } from "@/lib/db";

// Stripe webhook: flips is_pro when a subscription is created. Requires
// STRIPE_WEBHOOK_SECRET. Idempotent — safe to replay.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured." }, { status: 503 });
  const sig = req.headers.get("stripe-signature") ?? "";
  const body = await req.text();
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, secret);
  } catch {
    return NextResponse.json({ error: "Bad signature." }, { status: 400 });
  }
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = Number(session.client_reference_id);
    if (Number.isFinite(userId)) getDb().prepare("UPDATE users SET is_pro=1 WHERE id=?").run(userId);
  }
  return NextResponse.json({ received: true });
}
