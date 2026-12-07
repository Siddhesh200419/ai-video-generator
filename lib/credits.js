import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/configs/db";
import { users } from "@/configs/schema";

// How many credits a single video costs. Kept in one place so pricing can move
// without hunting through the codebase.
export const CREDITS_PER_VIDEO = 1;

// Atomically deducts credits. The guard (`credits >= amount`) lives inside the
// single UPDATE, so two concurrent dispatches can never drive the balance
// negative — the loser simply matches zero rows and is rejected. neon-http has
// no transactions, so this one conditional statement is the whole guarantee.
export async function spendCredits(userId, amount = CREDITS_PER_VIDEO) {
  const [row] = await db
    .update(users)
    .set({ credits: sql`${users.credits} - ${amount}` })
    .where(and(eq(users.id, userId), gte(users.credits, amount)))
    .returning({ credits: users.credits });

  return row ? { ok: true, credits: row.credits } : { ok: false, credits: null };
}

// Adds credits back to a user. Only ever called behind an idempotency guard
// (the per-video `credits_refunded` flag) so a retried failure handler or two
// overlapping recovery runs cannot credit the same job twice.
export async function refundCredits(userId, amount = CREDITS_PER_VIDEO) {
  const [row] = await db
    .update(users)
    .set({ credits: sql`${users.credits} + ${amount}` })
    .where(eq(users.id, userId))
    .returning({ credits: users.credits });

  return row?.credits ?? null;
}
