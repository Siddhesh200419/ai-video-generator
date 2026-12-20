"use client";

import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { CreditCard, LoaderCircle } from "lucide-react";
import { CREDIT_PACKS } from "@/lib/creditPolicy";
import { authedFetch } from "@/lib/authedFetch";
import { useAuthContext } from "@/app/provider";

// Loads Razorpay's hosted checkout once, on first purchase.
function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve(window.Razorpay);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () =>
      window.Razorpay ? resolve(window.Razorpay) : reject(new Error("Checkout unavailable"));
    script.onerror = () => reject(new Error("Checkout unavailable"));
    document.body.appendChild(script);
  });
}

const formatPrice = (amountMinor, currency) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 })
    .format(amountMinor / 100);

export default function BuyCredits() {
  const { user, refreshCredits } = useAuthContext();
  const [pending, setPending] = useState(null);
  // Tracks whether a payment was already handled, so a dismiss that fires
  // after success does not show a spurious "cancelled" message.
  const completed = useRef(false);

  const buy = async (pack) => {
    if (pending) return;
    setPending(pack.id);
    completed.current = false;
    try {
      // Price is set server-side; the response is the authoritative order.
      const response = await authedFetch("/api/v1/payments/checkout", {
        method: "POST",
        body: JSON.stringify({ packId: pack.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Unable to start checkout");

      const Razorpay = await loadRazorpay();
      const checkout = new Razorpay({
        key: data.keyId,
        order_id: data.orderId,
        amount: data.amountMinor,
        currency: data.currency,
        name: "AI Short Video Generator",
        description: `${pack.credits} credits`,
        prefill: { email: user?.email, name: user?.name },
        theme: { color: "#7c3aed" },
        // Razorpay hands back a signed payment; confirm it server-side so the
        // credits are granted immediately (no webhook required).
        handler: async (rzpResponse) => {
          completed.current = true;
          try {
            const verify = await authedFetch("/api/v1/payments/verify", {
              method: "POST",
              body: JSON.stringify({
                razorpay_order_id: rzpResponse.razorpay_order_id,
                razorpay_payment_id: rzpResponse.razorpay_payment_id,
                razorpay_signature: rzpResponse.razorpay_signature,
              }),
            });
            if (verify.ok) {
              const data = await verify.json();
              toast.success(
                data.credits ? `${data.credits} credits added.` : "Payment confirmed.",
              );
              await refreshCredits?.();
            } else if (verify.status === 202) {
              toast.success("Payment received. Credits will appear in a moment.");
              setTimeout(() => refreshCredits?.(), 3000);
            } else {
              toast.error("Payment received. We'll confirm it shortly.");
              setTimeout(() => refreshCredits?.(), 5000);
            }
          } catch {
            toast.error("Payment received. We'll confirm it shortly.");
            setTimeout(() => refreshCredits?.(), 5000);
          }
        },
        // Fired when the user closes the modal without completing a payment.
        ondismiss: () => {
          if (!completed.current) toast("Checkout closed. No payment was made.");
        },
      });
      checkout.on("payment.failed", () => toast.error("Payment failed. You were not charged."));
      checkout.open();
    } catch (error) {
      toast.error(error.message || "Checkout failed");
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
      {CREDIT_PACKS.map((pack) => (
        <button
          key={pack.id}
          type="button"
          disabled={Boolean(pending)}
          onClick={() => buy(pack)}
          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 text-left transition hover:border-primary/60 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-foreground">{pack.label}</span>
            <span className="block text-xs text-muted-foreground">{pack.caption}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary">
            {pending === pack.id ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <CreditCard aria-hidden="true" className="size-4" />
            )}
            {formatPrice(pack.amountMinor, pack.currency)}
          </span>
        </button>
      ))}
    </div>
  );
}
