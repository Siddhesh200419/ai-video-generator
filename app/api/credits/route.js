import { NextResponse } from "next/server";
import { requireUser, authErrorResponse } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";

export async function GET(req) {
  try {
    const user = await requireUser(req);
    const limited = await rateLimit(user.id, "read");
    if (limited) return limited;
    return NextResponse.json(
      { credits: user.credits },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}
