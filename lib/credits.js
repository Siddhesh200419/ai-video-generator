import { sql } from "drizzle-orm";
import { db } from "@/configs/db";
import { CREDITS_PER_VIDEO } from "@/lib/creditPolicy";
export { CREDITS_PER_VIDEO };

// PostgreSQL executes each data-modifying CTE as one atomic statement. This
// works with neon-http without an interactive transaction or compensating writes.
export async function createChargedVideo(user, data) {
  const result = await db.execute(sql`
    WITH charged AS (
      UPDATE users SET credits = credits - ${CREDITS_PER_VIDEO}
      WHERE id = ${user.id}::uuid AND credits >= ${CREDITS_PER_VIDEO}
      RETURNING id, credits
    ), video AS (
      INSERT INTO video_data
        (title, topic, script, video_style, caption, voice, language,
         uid, created_by, status, credits_cost)
      SELECT ${data.title}, ${data.topic}, ${data.script}, ${data.videoStyle},
        ${JSON.stringify(data.caption ?? null)}::jsonb, ${data.voice}, ${data.language},
        charged.id, ${user.email}, 'pending', ${CREDITS_PER_VIDEO}
      FROM charged
      RETURNING *
    ), logged AS (
      INSERT INTO credit_ledger (user_id, amount, balance_after, reason, video_id, operation_key)
      SELECT video.uid, ${-CREDITS_PER_VIDEO}::integer, charged.credits, 'video_spend', video.id,
        'video_spend:' || video.id::text
      FROM video JOIN charged ON charged.id = video.uid
      RETURNING id
    )
    SELECT video.* FROM video JOIN logged ON true
  `);
  const row = result.rows[0];
  // Raw SQL returns SQL column names; keep the existing API/event shape.
  return row ? Object.fromEntries(Object.entries(row).map(([key, value]) => [
    key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase()), value,
  ])) : null;
}

// Grants credits for a completed purchase. Idempotent by construction: the
// ledger insert is gated on the unique `operation_key` ('purchase:<payment id>')
// and only a newly-inserted row advances the balance, so a replayed webhook is a
// silent no-op instead of a double-credit. Locking the user row first serializes
// concurrent webhooks for the same account, and `balance_after` is computed from
// the locked balance so the audit trail always reconciles.
export async function grantPurchaseCredits({ userId, credits, providerPaymentId, paymentId }) {
  const result = await db.execute(sql`
    WITH locked AS MATERIALIZED (
      SELECT id, credits FROM users WHERE id = ${userId}::uuid FOR UPDATE
    ), gate AS (
      INSERT INTO credit_ledger (user_id, amount, balance_after, reason, payment_id, operation_key)
      SELECT locked.id, ${credits}::integer, locked.credits + ${credits}::integer, 'purchase',
        ${paymentId}::uuid, 'purchase:' || ${providerPaymentId}
      FROM locked
      ON CONFLICT (operation_key) DO NOTHING
      RETURNING user_id, amount
    ), updated AS (
      UPDATE users SET credits = users.credits + gate.amount
      FROM gate
      WHERE users.id = gate.user_id
      RETURNING users.id, users.credits
    )
    SELECT (SELECT count(*) FROM gate)::int AS inserted,
      COALESCE((SELECT credits FROM updated), (SELECT credits FROM locked))::int AS balance
  `);
  const row = result.rows[0];
  return row ? { inserted: row.inserted === 1, balance: row.balance } : { inserted: false, balance: null };
}

export async function failAndRefundVideoJobs(condition, errorMessage) {
  const result = await db.execute(sql`
    WITH candidates AS MATERIALIZED (
      SELECT id, uid, credits_cost, credits_refunded FROM video_data
      WHERE ${condition} AND status IN ('pending', 'generating')
      ORDER BY id FOR UPDATE
    ), failed AS (
      UPDATE video_data SET status = 'failed', error_message = ${errorMessage},
        credits_refunded = video_data.credits_refunded OR video_data.credits_cost > 0
      FROM candidates WHERE video_data.id = candidates.id
      RETURNING video_data.id, video_data.uid, candidates.credits_cost,
        candidates.credits_refunded AS previously_refunded
    ), refunds AS (
      SELECT * FROM failed WHERE credits_cost > 0 AND NOT previously_refunded
    ), totals AS (
      SELECT uid, sum(credits_cost)::integer AS amount FROM refunds GROUP BY uid
    ), locked_users AS MATERIALIZED (
      SELECT users.id FROM users JOIN totals ON totals.uid = users.id
      ORDER BY users.id FOR UPDATE OF users
    ), credited AS (
      UPDATE users SET credits = users.credits + totals.amount
      FROM totals JOIN locked_users ON locked_users.id = totals.uid
      WHERE users.id = totals.uid RETURNING users.id, users.credits
    ), logged AS (
      INSERT INTO credit_ledger (user_id, amount, balance_after, reason, video_id, operation_key)
      SELECT refunds.uid, refunds.credits_cost,
        credited.credits - COALESCE(sum(refunds.credits_cost) OVER (
          PARTITION BY refunds.uid ORDER BY refunds.id
          ROWS BETWEEN 1 FOLLOWING AND UNBOUNDED FOLLOWING
        ), 0)::integer,
        'video_refund', refunds.id, 'video_refund:' || refunds.id::text
      FROM refunds JOIN credited ON credited.id = refunds.uid
      RETURNING id
    )
    SELECT id, uid, credits_cost AS "creditsCost",
      (previously_refunded OR credits_cost > 0) AS "creditsRefunded" FROM failed
  `);
  return result.rows;
}
