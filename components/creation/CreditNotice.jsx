"use client";

import { useAuthContext } from "@/app/provider";
import { CREDITS_PER_VIDEO, hasVideoCredit } from "@/lib/creditPolicy";
import { CircleAlert, Coins, LoaderCircle, RefreshCw } from "lucide-react";
import BuyCredits from "./BuyCredits";

export default function CreditNotice() {
  const { credits, creditsError, refreshCredits } = useAuthContext();

  if (creditsError) {
    return (
      <div
        role="status"
        className="flex items-center justify-between gap-4 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3"
      >
        <div className="flex min-w-0 items-center gap-3">
          <CircleAlert aria-hidden="true" className="size-5 shrink-0 text-destructive" />
          <div>
            <p className="m-0 text-sm font-semibold text-foreground">Credits unavailable</p>
            <p className="m-0 text-xs text-muted-foreground">We couldn’t load your balance.</p>
          </div>
        </div>
        <button
          type="button"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-destructive hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={refreshCredits}
        >
          <RefreshCw aria-hidden="true" className="size-3.5" />
          Retry
        </button>
      </div>
    );
  }

  if (credits === null) {
    return (
      <div
        role="status"
        className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3"
      >
        <LoaderCircle aria-hidden="true" className="size-5 animate-spin text-primary" />
        <div>
          <p className="m-0 text-sm font-semibold">Checking credits</p>
          <p className="m-0 text-xs text-muted-foreground">Loading your current balance…</p>
        </div>
      </div>
    );
  }

  const hasCredit = hasVideoCredit(credits);

  return (
    <div>
      <div
        role="status"
        className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${
          hasCredit
            ? "border-border bg-card"
            : "border-destructive/30 bg-destructive/5"
        }`}
      >
        {hasCredit ? (
          <Coins aria-hidden="true" className="size-5 shrink-0 text-primary" />
        ) : (
          <CircleAlert aria-hidden="true" className="size-5 shrink-0 text-destructive" />
        )}
        <div className="min-w-0">
          <p className={`m-0 text-sm font-semibold ${hasCredit ? "text-foreground" : "text-destructive"}`}>
            {hasCredit
              ? `${credits} ${credits === 1 ? "credit" : "credits"} available`
              : "No credits left"}
          </p>
          <p className="m-0 text-xs leading-5 text-muted-foreground">
            {hasCredit
              ? `${CREDITS_PER_VIDEO} credit per video. Script generation is free.`
              : `Top up to keep generating. ${CREDITS_PER_VIDEO} credit per video.`}
          </p>
        </div>
      </div>
      {!hasCredit && <BuyCredits />}
    </div>
  );
}
