import { NextResponse } from "next/server";
import { fulfilPayment, markPaymentFailed } from "@/lib/payments";
import { verifyRazorpaySignature } from "@/lib/razorpay";

// Razorpay calls this on payment events. It is a reliability backstop for the
// synchronous /api/payments/verify path (which works without a webhook), so it
// verifies the signature and defers all crediting to the shared, idempotent
// fulfilPayment.
export const runtime = "nodejs";

export async function POST(req) {
  // Read the raw body before any parsing — the signature is computed over the
  // exact bytes Razorpay signed.
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");

  if (!verifyRazorpaySignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const eventType = event?.event;
  const entity = event?.payload?.payment?.entity;
  const orderId = entity?.order_id;
  const providerPaymentId = entity?.id;

  // Acknowledge unrelated events without touching balances.
  if (!orderId) {
    return NextResponse.json({ received: true });
  }

  try {
    if (eventType === "payment.failed") {
      await markPaymentFailed({ orderId, rawEvent: event });
      return NextResponse.json({ received: true });
    }

    // Only captured payments may grant credits — never payment.authorized or
    // payment.failed, both of which also carry order_id and id.
    if (
      eventType !== "payment.captured" ||
      entity?.status !== "captured" ||
      !providerPaymentId
    ) {
      return NextResponse.json({ received: true });
    }

    const result = await fulfilPayment({
      orderId,
      providerPaymentId,
      expectedAmount: entity.amount,
      expectedCurrency: entity.currency ?? null,
      rawEvent: event,
    });

    if (result.status === "unknown_order") {
      console.warn(`[payments/webhook] Unknown order ${orderId}`);
    } else if (result.status === "amount_mismatch") {
      console.error(
        `[payments/webhook] Amount mismatch for order ${orderId}: expected ${result.payment.amountMinor}, got ${entity.amount}`,
      );
    } else if (result.status === "currency_mismatch") {
      console.error(
        `[payments/webhook] Currency mismatch for order ${orderId}: expected ${result.payment.currency}, got ${entity.currency}`,
      );
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[POST /api/payments/webhook] Error:", error);
    // 500 asks Razorpay to retry; the grant stays idempotent across retries.
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
