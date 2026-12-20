import { NextResponse } from "next/server";
import { requireUser, authErrorResponse } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { fetchRazorpayPayment, verifyCheckoutSignature } from "@/lib/razorpay";
import { fulfilPayment } from "@/lib/payments";

// Synchronous fulfilment: called from the browser right after Razorpay Checkout
// succeeds. Needs only the API key secret (no webhook), which makes it the
// primary path in test mode and a fast confirmation in production.
export const runtime = "nodejs";

export async function POST(req) {
  let user;
  try {
    user = await requireUser(req);
  } catch (error) {
    return authErrorResponse(error);
  }

  const limited = await rateLimit(user.id, "generate");
  if (limited) return limited;

  try {
    const body = await req.json().catch(() => ({}));
    const orderId = body?.razorpay_order_id;
    const paymentId = body?.razorpay_payment_id;
    const signature = body?.razorpay_signature;

    if (!orderId || !paymentId || !signature) {
      return NextResponse.json({ error: "Missing payment fields" }, { status: 400 });
    }

    // 1. The signature proves the browser did not forge the order/payment pair.
    if (!verifyCheckoutSignature({ orderId, paymentId, signature })) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    // 2. The signature alone does not prove capture, so confirm with Razorpay.
    const payment = await fetchRazorpayPayment(paymentId);
    if (payment?.status !== "captured") {
      return NextResponse.json({ status: "pending" }, { status: 202 });
    }
    if (payment?.order_id && payment.order_id !== orderId) {
      return NextResponse.json({ error: "Order mismatch" }, { status: 409 });
    }

    // 3. Fulfil idempotently. Ownership, amount, and currency are enforced inside.
    const result = await fulfilPayment({
      orderId,
      providerPaymentId: paymentId,
      expectedAmount: payment.amount,
      expectedCurrency: payment.currency ?? null,
      expectedUserId: user.id,
    });

    if (result.status === "forbidden") {
      return NextResponse.json({ error: "Payment does not belong to this account" }, { status: 403 });
    }
    if (result.status === "amount_mismatch") {
      return NextResponse.json({ error: "Payment amount mismatch" }, { status: 409 });
    }
    if (result.status === "currency_mismatch") {
      return NextResponse.json({ error: "Payment currency mismatch" }, { status: 409 });
    }
    if (result.status === "unknown_order") {
      return NextResponse.json({ error: "Unknown order" }, { status: 404 });
    }

    return NextResponse.json({
      status: result.status,
      credits: result.payment?.creditsGranted ?? null,
    });
  } catch (error) {
    console.error("[POST /api/payments/verify] Error:", error);
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
