import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !process.env.STRIPE_PRO_PRICE_ID) {
    return NextResponse.json(
      { error: "Stripe is not configured yet. Set STRIPE_SECRET_KEY and STRIPE_PRO_PRICE_ID (test mode keys)." },
      { status: 503 }
    );
  }
  const stripe = new Stripe(key);
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: process.env.STRIPE_PRO_PRICE_ID, quantity: 1 }],
    client_reference_id: String(user.id),
    success_url: `${process.env.APP_URL ?? "http://localhost:3000"}/dashboard?pro=1`,
    cancel_url: `${process.env.APP_URL ?? "http://localhost:3000"}/strategies`,
  });
  return NextResponse.json({ url: session.url });
}
