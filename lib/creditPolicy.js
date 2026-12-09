// Shared pricing only: safe to import in client components.
export const CREDITS_PER_VIDEO = 1;

export function hasVideoCredit(credits) {
  return Number.isInteger(credits) && credits >= CREDITS_PER_VIDEO;
}

// Credit packs are the single source of truth for what a purchase costs. Both
// the client (display) and the server (order creation) import this list, so the
// price the server charges can never drift from the price the user saw. Amounts
// are in minor units (paise for INR). Edit here to change pricing.
export const CREDIT_PACKS = [
  { id: "starter", credits: 10, amountMinor: 9900, currency: "INR", label: "Starter", caption: "10 videos" },
  { id: "creator", credits: 50, amountMinor: 39900, currency: "INR", label: "Creator", caption: "50 videos" },
  { id: "studio", credits: 100, amountMinor: 69900, currency: "INR", label: "Studio", caption: "100 videos" },
];

export function getCreditPack(id) {
  return CREDIT_PACKS.find((pack) => pack.id === id) || null;
}
