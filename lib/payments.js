import { and, eq, ne } from "drizzle-orm";
import { db } from "@/configs/db";
import { payments } from "@/configs/schema";
import { grantPurchaseCredits } from "@/lib/credits";

// Marks a purchase as paid and grants its credits. Shared by the synchronous
// checkout verification and the Razorpay webhook so both paths credit exactly
// once: the status guard short-circuits replays, and the ledger's unique
// operation_key makes the grant itself idempotent.
//
// Returns { status } where status is one of:
//   'paid' | 'already_paid' | 'unknown_order' | 'amount_mismatch' | 'currency_mismatch' | 'forbidden'
export async function fulfilPayment({
  orderId,
  providerPaymentId,
  expectedAmount = null,
  expectedCurrency = null,
  expectedUserId = null,
  rawEvent = null,
}) {
  const [row] = await db
    .select()
    .from(payments)
    .where(eq(payments.providerOrderId, orderId))
    .limit(1);

  if (!row) return { status: "unknown_order" };

  // When called on behalf of a user, the order must be theirs.
  if (expectedUserId != null && row.userId !== expectedUserId) {
    return { status: "forbidden", payment: row };
  }

  // Never credit an amount that does not match what we charged.
  if (expectedAmount != null && row.amountMinor !== expectedAmount) {
    return { status: "amount_mismatch", payment: row };
  }

  // Never credit a payment captured in an unexpected currency.
  if (expectedCurrency != null && row.currency !== expectedCurrency) {
    return { status: "currency_mismatch", payment: row };
  }

  if (row.status === "paid") return { status: "already_paid", payment: row };

  const updated = await db
    .update(payments)
    .set({ providerPaymentId, status: "paid", rawEvent, updatedAt: new Date() })
    .where(and(eq(payments.id, row.id), ne(payments.status, "paid")))
    .returning({ id: payments.id });

  if (updated.length === 0) return { status: "already_paid", payment: row };

  await grantPurchaseCredits({
    userId: row.userId,
    credits: row.creditsGranted,
    providerPaymentId,
    paymentId: row.id,
  });

  return { status: "paid", payment: row };
}

// Records a failed payment attempt without ever overwriting a paid order.
export async function markPaymentFailed({ orderId, rawEvent = null }) {
  const updated = await db
    .update(payments)
    .set({ status: "failed", rawEvent, updatedAt: new Date() })
    .where(and(eq(payments.providerOrderId, orderId), eq(payments.status, "created")))
    .returning({ id: payments.id });

  return updated.length > 0;
}
