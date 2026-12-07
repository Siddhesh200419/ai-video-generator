import { db } from "@/configs/db";
import { videoData } from "@/configs/schema";
import { inngest } from "@/inngest/client";
import { NextResponse } from "next/server";
import { videoJobEvent } from "@/lib/videoJobs";
import { requireUser, authErrorResponse } from "@/lib/auth";
import { CREDITS_PER_VIDEO, spendCredits, refundCredits } from "@/lib/credits";
import { rateLimit } from "@/lib/ratelimit";

export async function POST(req) {
  let user;
  try {
    user = await requireUser(req);
  } catch (error) {
    return authErrorResponse(error);
  }

  const limited = await rateLimit(user.id, "generate");
  if (limited) return limited;

  try {
    const body = await req.json();
    let { title, topic, script, videoStyle, caption, voice, language } = body;

    // Sanitize title so single-letter artifacts like 'w' never persist
    if (!title || title.trim() === "w" || title.trim() === "W") {
      title = (typeof topic === "string" && topic.trim()) ? topic.trim() : "Untitled Short";
    } else {
      title = title.trim();
    }

    const resolvedLanguage =
      typeof language === "string" && ["english", "hindi", "marathi"].includes(language.toLowerCase())
        ? language.toLowerCase()
        : "english";

    // 1. Validate required fields BEFORE charging, so a malformed request never
    //    costs the user a credit.
    if (!title || !topic || !script || !videoStyle || !voice) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // 2. Charge upfront. The guard lives inside the single UPDATE, so concurrent
    //    dispatches cannot push the balance negative.
    const charge = await spendCredits(user.id, CREDITS_PER_VIDEO);
    if (!charge.ok) {
      return NextResponse.json(
        { error: "Not enough credits" },
        { status: 402 },
      );
    }

    // 3. Insert video record with status = 'pending'. If this fails the job
    //    never exists, so refund immediately — the credits cannot be recovered
    //    through the per-video guard.
    let newVideo;
    try {
      [newVideo] = await db
        .insert(videoData)
        .values({
          title,
          topic,
          script,
          videoStyle,
          caption,
          voice,
          language: resolvedLanguage,
          // Ownership comes from the verified token — never the request body.
          uid: user.id,
          createdBy: user.email,
          status: "pending",
          creditsCost: CREDITS_PER_VIDEO,
        })
        .returning();
    } catch (error) {
      await refundCredits(user.id, CREDITS_PER_VIDEO);
      console.error("[POST /api/generate-video-data] Insert failed, refunded:", error);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }

    // The committed pending row is also the outbox. If sending fails (or this
    // request dies here), the recovery function sends the same event later.
    try {
      await inngest.send(videoJobEvent(newVideo));
    } catch (error) {
      console.error("[POST /api/generate-video-data] Dispatch deferred:", error);
      return NextResponse.json(
        { recordId: newVideo.id, video: newVideo },
        { status: 202 },
      );
    }

    return NextResponse.json({ recordId: newVideo.id, video: newVideo });
  } catch (error) {
    console.error("[POST /api/generate-video-data] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
