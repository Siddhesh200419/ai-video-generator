import { db } from "@/configs/db";
import { videoData } from "@/configs/schema";
import { and, eq } from "drizzle-orm";
import { isVideoId } from "@/lib/shareVideo";

// Unlisted access: anyone with the UUID can watch a completed video.
// Never return owner identity, script, billing data, or intermediate assets.
export async function getSharedVideo(id) {
  if (!isVideoId(id)) return null;
  const [video] = await db
    .select({ title: videoData.title, downloadUrl: videoData.downloadUrl })
    .from(videoData)
    .where(and(eq(videoData.id, id), eq(videoData.status, "completed")))
    .limit(1);
  if (!video?.downloadUrl) return null;
  try {
    if (new URL(video.downloadUrl).protocol !== "https:") return null;
  } catch {
    return null;
  }
  return video;
}
