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
