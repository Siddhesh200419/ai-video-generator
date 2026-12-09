import crypto from "node:crypto";

// Razorpay REST integration without the SDK: order creation is a single
// authenticated POST and signature checks are one HMAC each, so pulling in the
// vendor package would add surface area for no benefit.
const RAZORPAY_API = "https://api.razorpay.com/v1";

export function razorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function razorpayAuth() {
  return Buffer.from(
    `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`,
  ).toString("base64");
}

// Constant-time hex compare. Returns false (never throws) on length mismatch.
function safeEqual(expectedHex, received) {
  const expectedBuf = Buffer.from(expectedHex);
  const receivedBuf = Buffer.from(String(received));
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

// Creates a Razorpay order. `amountMinor` is in paise (INR's minor unit).
export async function createRazorpayOrder({ amountMinor, currency, receipt, notes }) {
  const response = await fetch(`${RAZORPAY_API}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${razorpayAuth()}`,
    },
    body: JSON.stringify({ amount: amountMinor, currency, receipt, notes }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error?.description || "Razorpay order creation failed");
  }
  return data;
}

// Fetches a payment by id. Used to confirm the captured amount/status
// server-side during synchronous checkout verification.
export async function fetchRazorpayPayment(paymentId) {
  const response = await fetch(`${RAZORPAY_API}/payments/${paymentId}`, {
    headers: { Authorization: `Basic ${razorpayAuth()}` },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error?.description || "Unable to fetch payment");
  }
  return data;
}

// Verifies the signature Razorpay Checkout hands back to the browser
// (`razorpay_signature`). It is HMAC-SHA256 over "<order_id>|<payment_id>" keyed
// by the API key secret, so it works without any configured webhook.
export function verifyCheckoutSignature({ orderId, paymentId, signature }) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return safeEqual(expected, signature);
}

// Verifies the `X-Razorpay-Signature` header against the raw webhook body using
// the webhook secret. Only relevant when a webhook endpoint is configured.
export function verifyRazorpaySignature(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqual(expected, signature);
}
