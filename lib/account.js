import { sql } from "drizzle-orm";
import { db } from "@/configs/db";

export const DISPLAY_NAME_MAX_LENGTH = 80;

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

export function validateDisplayName(value) {
  if (typeof value !== "string") {
    return { ok: false, error: "Display name must be text." };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: false, error: "Display name cannot be empty." };
  }
  if (CONTROL_CHARS.test(trimmed)) {
    return { ok: false, error: "Display name contains invalid characters." };
  }
  if (trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
    return {
      ok: false,
      error: `Display name must be ${DISPLAY_NAME_MAX_LENGTH} characters or fewer.`,
    };
  }
  return { ok: true, name: trimmed };
}

export function toPublicProfile(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    pictureURL: user.pictureURL,
    credits: user.credits,
    createdAt: user.createdAt,
  };
}

// Aggregates account metrics directly from PostgreSQL for one verified user.
export async function getAccountSummary(userId) {
  const [videoRes, languageRes, styleRes, ledgerRes, paymentRes, activityRes] =
    await Promise.all([
      db.execute(sql`
        SELECT
          COUNT(*)::int AS total_videos,
          COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_videos,
          COUNT(*) FILTER (WHERE status IN ('pending', 'generating'))::int AS rendering_videos,
          COUNT(*) FILTER (WHERE status = 'failed')::int AS failed_videos,
          COUNT(*) FILTER (WHERE created_at >= now() - interval '30 days')::int AS videos_last_30_days,
          MAX(created_at) AS last_video_at
        FROM video_data
        WHERE uid = ${userId}::uuid
      `),
      db.execute(sql`
        SELECT
          COALESCE(NULLIF(LOWER(TRIM(language)), ''), 'english') AS language,
          COUNT(*)::int AS count
        FROM video_data
        WHERE uid = ${userId}::uuid
        GROUP BY 1
        ORDER BY count DESC, language ASC
      `),
      db.execute(sql`
        SELECT
          MIN(COALESCE(NULLIF(TRIM(video_style), ''), 'Other')) AS style,
          COUNT(*)::int AS count
        FROM video_data
        WHERE uid = ${userId}::uuid
        GROUP BY LOWER(COALESCE(NULLIF(TRIM(video_style), ''), 'Other'))
        ORDER BY count DESC, style ASC
        LIMIT 6
      `),
      db.execute(sql`
        SELECT
          COALESCE(SUM(-amount) FILTER (WHERE reason = 'video_spend'), 0)::int AS credits_spent,
          COALESCE(SUM(amount) FILTER (WHERE reason = 'video_refund'), 0)::int AS credits_refunded,
          COALESCE(SUM(amount) FILTER (WHERE reason = 'purchase'), 0)::int AS credits_purchased
        FROM credit_ledger
        WHERE user_id = ${userId}::uuid
      `),
      db.execute(sql`
        SELECT
          currency,
          COUNT(*)::int AS paid_orders,
          COALESCE(SUM(amount_minor), 0)::int AS total_paid_minor
        FROM payments
        WHERE user_id = ${userId}::uuid AND status = 'paid'
        GROUP BY currency
        ORDER BY paid_orders DESC, currency ASC
      `),
      db.execute(sql`
        SELECT
          cl.id,
          cl.reason,
          cl.amount,
          cl.balance_after,
          cl.video_id,
          cl.payment_id,
          cl.created_at,
          v.title AS video_title,
          v.topic AS video_topic,
          p.pack_id AS pack_id
        FROM credit_ledger cl
        LEFT JOIN video_data v ON v.id = cl.video_id AND v.uid = ${userId}::uuid
        LEFT JOIN payments p ON p.id = cl.payment_id AND p.user_id = ${userId}::uuid
        WHERE cl.user_id = ${userId}::uuid
        ORDER BY cl.created_at DESC, cl.id DESC
        LIMIT 8
      `),
    ]);

  const v = videoRes.rows[0] || {};
  const l = ledgerRes.rows[0] || {};
  const creditsSpent = Number(l.credits_spent) || 0;
  const creditsRefunded = Number(l.credits_refunded) || 0;
  const creditsPurchased = Number(l.credits_purchased) || 0;

  return {
    stats: {
      totalVideos: Number(v.total_videos) || 0,
      completedVideos: Number(v.completed_videos) || 0,
      renderingVideos: Number(v.rendering_videos) || 0,
      failedVideos: Number(v.failed_videos) || 0,
      videosLast30Days: Number(v.videos_last_30_days) || 0,
      lastVideoAt: v.last_video_at || null,
      creditsSpent,
      creditsRefunded,
      netCreditsSpent: Math.max(0, creditsSpent - creditsRefunded),
      creditsPurchased,
      paymentsByCurrency: paymentRes.rows.map((row) => ({
        currency: row.currency,
        paidOrders: Number(row.paid_orders) || 0,
        totalPaidMinor: Number(row.total_paid_minor) || 0,
      })),
    },
    byLanguage: languageRes.rows.map((row) => ({
      language: row.language,
      count: Number(row.count) || 0,
    })),
    byStyle: styleRes.rows.map((row) => ({
      style: row.style,
      count: Number(row.count) || 0,
    })),
    recentActivity: activityRes.rows.map((row) => ({
      id: row.id,
      reason: row.reason,
      amount: Number(row.amount) || 0,
      balanceAfter: Number(row.balance_after) || 0,
      videoId: row.video_id || null,
      videoTitle: row.video_title || row.video_topic || null,
      paymentId: row.payment_id || null,
      packId: row.pack_id || null,
      createdAt: row.created_at,
    })),
  };
}

