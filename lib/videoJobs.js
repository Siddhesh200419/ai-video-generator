import { db } from "@/configs/db";
import { videoData } from "@/configs/schema";
import { and, eq, gt, inArray, lt } from "drizzle-orm";
import { refundCredits } from "@/lib/credits";

export const RENDER_TIMEOUT_MS = 15 * 60 * 1000;
export const DISPATCH_TIMEOUT_MS = 30 * 60 * 1000;
export const JOB_TIMEOUT_MS = 2 * 60 * 60 * 1000;

// Terminal records must never be revived by a late step or failure callback.
export const activeVideoJob = (recordId) =>
  and(
    eq(videoData.id, recordId),
    inArray(videoData.status, ["pending", "generating"]),
  );

export async function failVideoJobs(condition, error) {
  const errorMessage = (
    error?.message || String(error || "Video generation failed")
  ).slice(0, 2000);

  // Flip only still-active jobs to failed and read back what was charged, so we
  // know which users (and how much) to refund.
  const failed = await db
    .update(videoData)
    .set({ status: "failed", errorMessage })
    .where(and(condition, inArray(videoData.status, ["pending", "generating"])))
    .returning({
      id: videoData.id,
      uid: videoData.uid,
      creditsCost: videoData.creditsCost,
      creditsRefunded: videoData.creditsRefunded,
    });

  // Refund every charged-but-unrefunded job exactly once. Claiming the row by
  // setting creditsRefunded = true is the guard: a retried failure handler or a
  // concurrent recovery run finds no rows left to claim and refunds nothing.
  const refundable = failed.filter(
    (row) => row.creditsCost > 0 && !row.creditsRefunded,
  );
  if (refundable.length === 0) return failed;

  const claimed = await db
    .update(videoData)
    .set({ creditsRefunded: true })
    .where(
      and(
        inArray(videoData.id, refundable.map((row) => row.id)),
        gt(videoData.creditsCost, 0),
        eq(videoData.creditsRefunded, false),
      ),
    )
    .returning({ uid: videoData.uid, creditsCost: videoData.creditsCost });

  const totals = new Map();
  for (const row of claimed) {
    totals.set(row.uid, (totals.get(row.uid) || 0) + row.creditsCost);
  }
  for (const [uid, amount] of totals) {
    await refundCredits(uid, amount);
  }

  return failed;
}

export const failVideoJob = (recordId, error) =>
  failVideoJobs(eq(videoData.id, recordId), error);

// The pending video row is the durable outbox. Both senders reconstruct the
// same event from it, including an ID that deduplicates ambiguous send failures.
export function videoJobEvent(video) {
  return {
    id: `generate-video-data-${video.id}`,
    name: "generate-video-data",
    data: {
      recordId: video.id,
      title: video.title,
      topic: video.topic,
      script: video.script,
      videoStyle: video.videoStyle,
      caption: video.caption,
      voice: video.voice,
      language: video.language || "english",
      uid: video.uid,
      createdBy: video.createdBy,
    },
  };
}

export function expireVideoJobs(status, timeoutMs, message) {
  return failVideoJobs(
    and(
      eq(videoData.status, status),
      lt(videoData.createdAt, new Date(Date.now() - timeoutMs)),
    ),
    new Error(message),
  );
}
