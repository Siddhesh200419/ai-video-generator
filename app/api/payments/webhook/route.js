import { NextResponse } from "next/server";
import { fulfilPayment } from "@/lib/payments";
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

  const entity = event?.payload?.payment?.entity;
  const orderId = entity?.order_id;
  const providerPaymentId = entity?.id;

  // Not a captured-payment event (or missing identifiers): acknowledge so
  // Razorpay stops retrying, but do nothing.
  if (!orderId || !providerPaymentId) {
    return NextResponse.json({ received: true });
  }

  try {
    const result = await fulfilPayment({
      orderId,
      providerPaymentId,
      expectedAmount: entity.amount,
      rawEvent: event,
    });

    if (result.status === "unknown_order") {
      console.warn(`[payments/webhook] Unknown order ${orderId}`);
    } else if (result.status === "amount_mismatch") {
      console.error(
        `[payments/webhook] Amount mismatch for order ${orderId}: expected ${result.payment.amountMinor}, got ${entity.amount}`,
      );
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[POST /api/payments/webhook] Error:", error);
    // 500 asks Razorpay to retry; the grant stays idempotent across retries.
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
