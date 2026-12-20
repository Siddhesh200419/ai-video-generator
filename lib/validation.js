import { getCaptionStyle } from "@/lib/captionStyles";
import { isSupportedVoice } from "@/lib/voiceDirection";

export const MAX_SCRIPT_CHARACTERS = 5000;
export const MAX_CAPTION_JSON_BYTES = 2048;
export const MAX_PICTURE_URL_LENGTH = 2048;
export const ALLOWED_AUDIO_MODELS = new Set(["gemini-3.8-flash-tts"]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX_COLOR_REGEX = /^#[0-9a-f]{6}$/i;
const ALLOWED_CAPTION_FONTS = new Set([
  "Bricolage Grotesque",
  "Inter",
  "Outfit",
  "JetBrains Mono",
]);
const ALLOWED_CAPTION_POSITIONS = new Set(["top", "middle", "bottom"]);
const ALLOWED_VIDEO_STYLES = new Set([
  "cinematic",
  "dark fantasy",
  "anime",
  "comic",
  "realistic photo",
  "watercolor",
  "cyberpunk",
  "minimal 3d",
  "realistic",
  "gta",
  "cartoon",
]);

export function isUuid(value) {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function validateScriptText(value) {
  if (typeof value !== "string" || !value.trim()) {
    return { ok: false, error: "Script is required." };
  }
  const trimmed = value.trim();
  if (trimmed.length > MAX_SCRIPT_CHARACTERS) {
    return {
      ok: false,
      error: `Script must be ${MAX_SCRIPT_CHARACTERS} characters or fewer.`,
    };
  }
  return { ok: true, value: trimmed };
}

export function validateVideoStyle(value) {
  if (typeof value !== "string" || !value.trim()) {
    return { ok: false, error: "Video style is required." };
  }
  const trimmed = value.trim();
  if (!ALLOWED_VIDEO_STYLES.has(trimmed.toLowerCase())) {
    return { ok: false, error: "Unsupported video style." };
  }
  return { ok: true, value: trimmed };
}

export function validateVoice(value) {
  if (!isSupportedVoice(value)) {
    return { ok: false, error: "Unsupported voice." };
  }
  return { ok: true, value: value.trim() };
}

export function sanitizeCaption(caption) {
  if (caption === undefined || caption === null) {
    return { ok: true, value: null };
  }
  if (typeof caption !== "object" || Array.isArray(caption)) {
    return { ok: false, error: "Caption configuration must be an object." };
  }

  let serializedSize = 0;
  try {
    serializedSize = Buffer.byteLength(JSON.stringify(caption), "utf8");
  } catch {
    return { ok: false, error: "Invalid caption configuration." };
  }
  if (serializedSize > MAX_CAPTION_JSON_BYTES) {
    return { ok: false, error: "Caption configuration is too large." };
  }

  const sanitized = {};

  if (caption.name !== undefined) {
    if (
      typeof caption.name !== "string" ||
      !caption.name.trim() ||
      caption.name.length > 80 ||
      !getCaptionStyle(caption.name.trim())
    ) {
      return { ok: false, error: "Unsupported caption style." };
    }
    sanitized.name = caption.name.trim();
  }

  if (caption.font !== undefined) {
    if (
      typeof caption.font !== "string" ||
      !ALLOWED_CAPTION_FONTS.has(caption.font)
    ) {
      return { ok: false, error: "Unsupported caption font." };
    }
    sanitized.font = caption.font;
  }

  if (caption.color !== undefined) {
    if (
      typeof caption.color !== "string" ||
      !HEX_COLOR_REGEX.test(caption.color)
    ) {
      return { ok: false, error: "Caption color must be a 6-digit hex code." };
    }
    sanitized.color = caption.color.toLowerCase();
  }

  if (caption.position !== undefined) {
    if (
      typeof caption.position !== "string" ||
      !ALLOWED_CAPTION_POSITIONS.has(caption.position)
    ) {
      return { ok: false, error: "Unsupported caption position." };
    }
    sanitized.position = caption.position;
  }

  if (caption.filmGrain !== undefined) {
    if (typeof caption.filmGrain !== "boolean") {
      return { ok: false, error: "filmGrain must be a boolean." };
    }
    sanitized.filmGrain = caption.filmGrain;
  }

  if (caption.style !== undefined) {
    if (typeof caption.style !== "string" || caption.style.length > 250) {
      return { ok: false, error: "Invalid caption style classes." };
    }
    sanitized.style = caption.style;
  }

  return { ok: true, value: sanitized };
}

function isAllowedPictureHost(hostname) {
  const host = hostname.toLowerCase();
  return (
    host === "lh3.googleusercontent.com" ||
    host.endsWith(".googleusercontent.com") ||
    host === "firebasestorage.googleapis.com" ||
    host.endsWith(".amazonaws.com")
  );
}

// Returns a validated HTTPS avatar URL from allowed hosts, or "" when absent/invalid.
export function sanitizePictureURL(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_PICTURE_URL_LENGTH) return "";

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return "";
    if (!isAllowedPictureHost(parsed.hostname)) return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function isAllowedDownloadUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "https:") return false;
    return parsed.hostname.toLowerCase().endsWith(".amazonaws.com");
  } catch {
    return false;
  }
}

export function toSafeVideoFilename(title) {
  const cleaned = (typeof title === "string" ? title : "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${cleaned || "reelforge-short"}.mp4`;
}

