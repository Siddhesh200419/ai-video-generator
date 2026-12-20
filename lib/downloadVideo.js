import { authedFetch } from "@/lib/authedFetch";
import { toSafeVideoFilename } from "@/lib/validation";

export async function downloadVideoFile(videoId, title) {
  if (!videoId) throw new Error("Video ID is missing");

  const resp = await authedFetch(`/api/v1/videos/${videoId}/download`, {
    cache: "no-store",
  });

  if (!resp.ok) {
    const data = await resp.json().catch(() => ({}));
    throw new Error(data?.error || "Failed to download video");
  }

  const blob = await resp.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = toSafeVideoFilename(title);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

