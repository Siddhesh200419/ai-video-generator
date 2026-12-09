import { eq } from "drizzle-orm";
import { db } from "@/configs/db";
import { payments } from "@/configs/schema";
import { grantPurchaseCredits } from "@/lib/credits";

// Marks a purchase as paid and grants its credits. Shared by the synchronous
// checkout verification and the Razorpay webhook so both paths credit exactly
// once: the status guard short-circuits replays, and the ledger's unique
// operation_key makes the grant itself idempotent.
//
// Returns { status } where status is one of:
//   'paid' | 'already_paid' | 'unknown_order' | 'amount_mismatch' | 'forbidden'
export async function fulfilPayment({
  orderId,
  providerPaymentId,
  expectedAmount = null,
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

  if (row.status === "paid") return { status: "already_paid", payment: row };

  await db
    .update(payments)
    .set({ providerPaymentId, status: "paid", rawEvent, updatedAt: new Date() })
    .where(eq(payments.id, row.id));

  await grantPurchaseCredits({
    userId: row.userId,
    credits: row.creditsGranted,
    providerPaymentId,
    paymentId: row.id,
  });

  return { status: "paid", payment: row };
}
