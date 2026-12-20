// Shares use the application's origin; storage URLs remain playback sources.
export function videoSharePath(id) {
  return id ? `/share/${encodeURIComponent(id)}` : "";
}

export function videoShareUrl(id, origin) {
  const path = videoSharePath(id);
  return path && origin ? new URL(path, origin).href : path;
}

export function isVideoId(id) {
  return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}
