import { db } from "@/configs/db";
import { payments } from "@/configs/schema";
import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser, authErrorResponse } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

// Projection for the billing list. Deliberately omits `rawEvent` (the full
// provider payload) — the table only needs the human-readable purchase facts.
const listColumns = {
  id: payments.id,
  packId: payments.packId,
  amountMinor: payments.amountMinor,
  currency: payments.currency,
  creditsGranted: payments.creditsGranted,
  status: payments.status,
  createdAt: payments.createdAt,
};

// GET /api/payments?limit=<n>
// Returns the caller's purchases, newest first.
export async function GET(req) {
  let user;
  try {
    user = await requireUser(req);
  } catch (error) {
    return authErrorResponse(error);
  }

  const limited = await rateLimit(user.id, "read");
  if (limited) return limited;

  try {
    const { searchParams } = new URL(req.url);
    const requestedLimit = Number(searchParams.get("limit"));
    const limit =
      Number.isFinite(requestedLimit) && requestedLimit > 0
        ? Math.min(Math.floor(requestedLimit), MAX_LIMIT)
        : DEFAULT_LIMIT;

    // Ownership comes from the verified token — never a query parameter.
    const rows = await db
      .select(listColumns)
      .from(payments)
      .where(eq(payments.userId, user.id))
      .orderBy(desc(payments.createdAt))
      .limit(limit);

    // Per-user financial data: never cache at the edge or in the browser.
    return NextResponse.json(
      { payments: rows },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[GET /api/payments] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
