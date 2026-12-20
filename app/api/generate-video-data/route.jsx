import { inngest } from "@/inngest/client";
import { NextResponse } from "next/server";
import { videoJobEvent } from "@/lib/videoJobs";
import { requireUser, authErrorResponse } from "@/lib/auth";
import { createChargedVideo } from "@/lib/credits";
import { rateLimit } from "@/lib/ratelimit";
import {
  MAX_TITLE_CHARACTERS,
  MAX_TOPIC_CHARACTERS,
} from "@/lib/scriptInputLimits";
import {
  sanitizeCaption,
  validateScriptText,
  validateVideoStyle,
  validateVoice,
} from "@/lib/validation";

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
    let { title, topic, script, videoStyle, caption, voice, language } = body || {};

    // Sanitize title so single-letter artifacts like 'w' never persist
    const rawTitle = typeof title === "string" ? title.trim() : "";
    const rawTopic = typeof topic === "string" ? topic.trim() : "";
    if (!rawTitle || rawTitle === "w" || rawTitle === "W") {
      title = rawTopic || "Untitled Short";
    } else {
      title = rawTitle;
    }

    const resolvedLanguage =
      typeof language === "string" && ["english", "hindi", "marathi"].includes(language.toLowerCase())
        ? language.toLowerCase()
        : "english";

    // 1. Validate required fields BEFORE charging, so a malformed request never
    //    costs the user a credit.
    if (!title || !rawTopic || !script || !videoStyle || !voice) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (title.length > MAX_TITLE_CHARACTERS) {
      return NextResponse.json(
        { error: `Video title must be ${MAX_TITLE_CHARACTERS} characters or fewer.` },
        { status: 400 },
      );
    }

    if (rawTopic.length > MAX_TOPIC_CHARACTERS) {
      return NextResponse.json(
        { error: `Topic must be ${MAX_TOPIC_CHARACTERS} characters or fewer.` },
        { status: 400 },
      );
    }

    const scriptCheck = validateScriptText(script);
    if (!scriptCheck.ok) {
      return NextResponse.json({ error: scriptCheck.error }, { status: 400 });
    }

    const styleCheck = validateVideoStyle(videoStyle);
    if (!styleCheck.ok) {
      return NextResponse.json({ error: styleCheck.error }, { status: 400 });
    }

    const voiceCheck = validateVoice(voice);
    if (!voiceCheck.ok) {
      return NextResponse.json({ error: voiceCheck.error }, { status: 400 });
    }

    const captionCheck = sanitizeCaption(caption);
    if (!captionCheck.ok) {
      return NextResponse.json({ error: captionCheck.error }, { status: 400 });
    }

    // Debit, pending outbox row, and ledger entry are one database statement.
    // Any insert/ledger failure rolls back the debit automatically.
    const newVideo = await createChargedVideo(user, {
      title,
      topic: rawTopic,
      script: scriptCheck.value,
      videoStyle: styleCheck.value,
      caption: captionCheck.value,
      voice: voiceCheck.value,
      language: resolvedLanguage,
    });
    if (!newVideo) {
      return NextResponse.json(
        { error: "Not enough credits", code: "INSUFFICIENT_CREDITS" },
        { status: 402 },
      );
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
