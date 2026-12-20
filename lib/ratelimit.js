import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

// Upstash Redis REST credentials. When they are absent (local dev, CI, or a
// deployment that hasn't configured Upstash yet) the limiter degrades to a
// no-op so the app keeps working — rate limiting is a guard, not a hard
// dependency. Set these two vars to turn it on.
const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

// "Balanced" profile. Paid endpoints get a burst window AND a daily budget so a
// script cannot burn the whole day's AI spend in a minute. Each entry is an
// independent sliding window that must pass.
const TIERS = {
  generate: [
    { limit: 10, window: "1 m" },
    { limit: 100, window: "1 d" },
  ],
  read: [{ limit: 60, window: "1 m" }],
};

// Limiters are built once and reused (they hold no per-request state).
const limiters = new Map();
let missingLimiterWarned = false;

function getLimiter(tier, index, { limit, window }) {
  const key = `${tier}:${index}`;
  let limiter = limiters.get(key);

  if (!limiter && redis) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(limit, window),
      prefix: `ratelimit:${tier}:${index}`,
      analytics: false,
    });

    limiters.set(key, limiter);
  }

  return limiter;
}
/**
 * Checks every window for a tier against `identifier` (a user id or IP).
 * Returns a ready 429/503 NextResponse when blocked, or null when the request
 * may proceed. Fails closed in production if Upstash credentials are missing
 * (unless explicitly overridden via ALLOW_UNLIMITED_IN_PROD=true) so a
 * misconfigured deployment cannot leave paid AI endpoints wide open.
 */
export async function rateLimit(identifier, tier) {
  const windows = TIERS[tier];
  if (!windows || !identifier) return null;

  if (!redis) {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.ALLOW_UNLIMITED_IN_PROD !== "true"
    ) {
      if (!missingLimiterWarned) {
        missingLimiterWarned = true;
        console.error(
          "[ratelimit] Upstash Redis credentials missing in production; blocking rate-limited requests.",
        );
      }
      return NextResponse.json(
        { error: "Service temporarily unavailable." },
        { status: 503 },
      );
    }
    return null;
  }

  for (const [index, window] of windows.entries()) {
    try {
      const { success, reset } = await getLimiter(tier, index, window).limit(identifier);
      if (!success) {
        const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
        return NextResponse.json(
          { error: "Too many requests. Please slow down and try again shortly." },
          { status: 429, headers: { "Retry-After": String(retryAfter) } },
        );
      }
    } catch (error) {
      console.error("[ratelimit] check failed, allowing request:", error?.message || error);
      return null;
    }
  }

  return null;
}

// Best-effort caller identity for endpoints that run before/without auth.
export function clientIp(req) {
  const forwarded = req.headers?.get?.("x-forwarded-for") || "";
  return forwarded.split(",")[0].trim() || "unknown";
}
