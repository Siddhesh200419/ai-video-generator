"use client";

import { useAuthContext } from "@/app/provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { authedFetch } from "@/lib/authedFetch";
import { getCreditPack } from "@/lib/creditPolicy";
import BuyCredits from "@/components/creation/BuyCredits";
import { Coins, Loader2, Receipt, RefreshCw } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";

const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : DATE_FORMATTER.format(date);
};

const formatAmount = (amountMinor, currency) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amountMinor / 100);

const packLabel = (packId) => {
  const pack = getCreditPack(packId);
  return pack ? `${pack.label} · ${pack.credits} credits` : "Credit pack";
};

const getStatusBadge = (status) => {
  switch (status) {
    case "paid":
      return <Badge className="bg-accent text-accent-foreground">Paid</Badge>;
    case "failed":
      return <Badge variant="destructive">Failed</Badge>;
    case "created":
    default:
      return <Badge variant="secondary">Awaiting payment</Badge>;
  }
};

function PaymentList() {
  const { user, credits } = useAuthContext();
  const [paymentList, setPaymentList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchPayments = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError(false);
    try {
      const response = await authedFetch("/api/v1/payments", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load payments");
      const data = await response.json();
      setPaymentList(Array.isArray(data?.payments) ? data.payments : []);
    } catch (err) {
      console.error("Error fetching payments:", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const balanceLabel =
    credits === null
      ? "Credits unavailable"
      : `${credits} ${credits === 1 ? "credit" : "credits"} available`;

  return (
    <div>
      {/* Current balance + top-up */}
      <Card className="mb-8 gap-0 rounded-xl border-border bg-card p-5 shadow-none">
        <div className="flex items-center gap-3">
          <Coins aria-hidden="true" className="size-5 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="m-0 text-sm font-semibold">{balanceLabel}</p>
            <p className="m-0 text-xs text-muted-foreground">
              Buy a credit pack to keep generating videos.
            </p>
          </div>
        </div>
        <BuyCredits />
      </Card>

      <h3 className="mb-4 text-lg font-semibold tracking-tight">Purchase history</h3>

      {loading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="flex animate-pulse items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-4"
            >
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-lg bg-muted" />
                <div className="space-y-2">
                  <div className="h-4 w-40 rounded bg-muted" />
                  <div className="h-3 w-24 rounded bg-muted" />
                </div>
              </div>
              <div className="h-4 w-16 rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div
          role="status"
          className="flex items-center justify-between gap-4 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <RefreshCw aria-hidden="true" className="size-5 shrink-0 text-destructive" />
            <p className="m-0 text-sm font-semibold text-foreground">
              We couldn’t load your purchases.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 gap-1.5 shadow-none"
            onClick={fetchPayments}
          >
            <RefreshCw className="size-3.5" />
            Retry
          </Button>
        </div>
      ) : paymentList.length === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center gap-4 rounded-xl border border-border bg-card p-12">
          <Receipt className="size-16 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground text-lg font-medium !mb-0">
            No purchases yet.
          </p>
          <p className="text-muted-foreground text-sm !mt-0">
            Buy a credit pack above to get started.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {paymentList.map((payment) => (
            <Card
              key={payment.id}
              className="flex-row items-center justify-between gap-4 rounded-xl border-border bg-card px-4 py-4 shadow-none"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent">
                  <Receipt aria-hidden="true" className="size-5 text-primary" />
                </span>
                <div className="min-w-0">
                  <p className="m-0 truncate text-sm font-semibold">
                    {packLabel(payment.packId)}
                  </p>
                  <p className="m-0 text-xs text-muted-foreground">
                    {formatDate(payment.createdAt)}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-4">
                <span className="text-sm font-semibold tabular-nums">
                  {formatAmount(payment.amountMinor, payment.currency)}
                </span>
                {getStatusBadge(payment.status)}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default PaymentList;
