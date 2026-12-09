import { NextResponse } from "next/server";
import { db } from "@/configs/db";
import { payments } from "@/configs/schema";
import { requireUser, authErrorResponse } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { getCreditPack } from "@/lib/creditPolicy";
import { createRazorpayOrder, razorpayConfigured } from "@/lib/razorpay";

// POST /api/payments/checkout
// Creates a Razorpay order for a credit pack and records it as a 'created'
// payment. The price is always taken from the server-side pack definition, never
// from the client, so a tampered request cannot buy credits below cost.
export async function POST(req) {
  let user;
  try {
    user = await requireUser(req);
  } catch (error) {
    return authErrorResponse(error);
  }

  const limited = await rateLimit(user.id, "generate");
  if (limited) return limited;

  if (!razorpayConfigured()) {
    return NextResponse.json({ error: "Payments are not configured" }, { status: 503 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const pack = getCreditPack(body?.packId);
    if (!pack) {
      return NextResponse.json({ error: "Unknown credit pack" }, { status: 400 });
    }

    const order = await createRazorpayOrder({
      amountMinor: pack.amountMinor,
      currency: pack.currency,
      receipt: `rcpt_${user.id}_${Date.now()}`,
      notes: { userId: user.id, packId: pack.id },
    });

    const [row] = await db
      .insert(payments)
      .values({
        userId: user.id,
        provider: "razorpay",
        providerOrderId: order.id,
        packId: pack.id,
        amountMinor: pack.amountMinor,
        currency: pack.currency,
        creditsGranted: pack.credits,
        status: "created",
      })
      .returning();

    return NextResponse.json({
      paymentRecordId: row.id,
      orderId: order.id,
      amountMinor: pack.amountMinor,
      currency: pack.currency,
      credits: pack.credits,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.error("[POST /api/payments/checkout] Error:", error);
    return NextResponse.json({ error: "Unable to start checkout" }, { status: 500 });
  }
}
