import { db } from "@/configs/db";
import { videoData } from "@/configs/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser, authErrorResponse } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import {
  isAllowedDownloadUrl,
  isUuid,
  toSafeVideoFilename,
} from "@/lib/validation";

// GET /api/video/[id]/download
// Streams the owner's rendered MP4 with Content-Disposition: attachment so
// browsers save the file instead of playing it in a new tab.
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
      .select({
        id: videoData.id,
        uid: videoData.uid,
        title: videoData.title,
        status: videoData.status,
        downloadUrl: videoData.downloadUrl,
      })
      .from(videoData)
      .where(eq(videoData.id, id))
      .limit(1);

    if (!video || video.uid !== user.id) {
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    if (video.status !== "completed" || !video.downloadUrl) {
      return NextResponse.json({ error: "Video is not ready for download" }, { status: 409 });
    }

    if (!isAllowedDownloadUrl(video.downloadUrl)) {
      return NextResponse.json({ error: "Download source unavailable" }, { status: 502 });
    }

    const upstream = await fetch(video.downloadUrl, {
      redirect: "error",
      cache: "no-store",
    });

    if (!upstream.ok || !upstream.body) {
      return NextResponse.json({ error: "Unable to fetch video file" }, { status: 502 });
    }

    const headers = new Headers({
      "Content-Type": "video/mp4",
      "Content-Disposition": `attachment; filename="${toSafeVideoFilename(video.title)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    const contentLength = upstream.headers.get("content-length");
    if (contentLength) headers.set("Content-Length", contentLength);

    return new Response(upstream.body, { status: 200, headers });
  } catch (error) {
    console.error("[GET /api/video/[id]/download] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

