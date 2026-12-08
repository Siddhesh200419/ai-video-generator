// Shared pricing only: safe to import in client components.
export const CREDITS_PER_VIDEO = 1;

export function hasVideoCredit(credits) {
  return Number.isInteger(credits) && credits >= CREDITS_PER_VIDEO;
}
