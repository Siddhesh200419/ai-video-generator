import { db } from "@/configs/db";
import { videoData } from "@/configs/schema";
import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { deleteFiles } from "@/lib/storage";
import { requireUser, authErrorResponse } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { isUuid } from "@/lib/validation";

// GET /api/video/[id]
// Returns a single video record by its UUID, scoped to the authenticated owner.
// Polled by VideoList and play-video page to track status.
export async function GET(req, { params }) {
  let user;
  try {
    user = await requireUser(req);
  } catch (error) {
    return authErrorResponse(error);
  }

  const limited = await rateLimit(user.id, "read");
  if (limited) return limited;

  try {
    const { id } = await params;

    if (!isUuid(id)) {
      return NextResponse.json({ error: "Invalid video id" }, { status: 400 });
    }

    const [video] = await db
      .select()
      .from(videoData)
      .where(eq(videoData.id, id))
      .limit(1);

    // Hide other users' records behind a 404 so ids cannot be probed.
    if (!video || video.uid !== user.id) {
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    return NextResponse.json(video);
  } catch (error) {
    console.error("[GET /api/video/[id]] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE /api/video/[id]
// Removes the caller's database record and best-effort cleans up its S3 assets
// (audio + scene images). The rendered MP4 lives in Remotion's own bucket
// and is left to expire via its lifecycle rule.
export async function DELETE(req, { params }) {
  let user;
  try {
    user = await requireUser(req);
  } catch (error) {
    return authErrorResponse(error);
  }

  const limited = await rateLimit(user.id, "read");
  if (limited) return limited;

  try {
    const { id } = await params;

    if (!isUuid(id)) {
      return NextResponse.json({ error: "Invalid video id" }, { status: 400 });
    }

    const [video] = await db
      .select()
      .from(videoData)
      .where(eq(videoData.id, id))
      .limit(1);

    if (!video) {
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }
    // Owner is the verified token identity, not a client-supplied uid.
    if (video.uid !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Delete the DB row first — it is the source of truth, so a storage
    // hiccup can never leave an undeletable record behind.
    // Keep active jobs available to recovery so a later failure can refund
    // them. Deletion never deletes their independent credit-ledger entries.
    const deleted = await db.delete(videoData).where(and(
      eq(videoData.id, id),
      eq(videoData.uid, user.id),
      inArray(videoData.status, ["completed", "failed"]),
    )).returning({ id: videoData.id });
    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Wait for video generation to finish before deleting it." },
        { status: 409 },
      );
    }

    // Best-effort asset cleanup (keys are derived, no bucket listing needed).
    const keys = [];
    if (video.audioUrl) keys.push(`audio/${id}.wav`);
    const imageCount = Array.isArray(video.images) ? video.images.length : 0;
    for (let i = 0; i < imageCount; i++) {
      keys.push(`images/${id}/scene-${i}.jpg`);
    }
    await deleteFiles(keys);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/video/[id]] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
