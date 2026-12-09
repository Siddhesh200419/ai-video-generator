import React from "react";
import PaymentList from "./_components/PaymentList";

export default function Billing() {
  return (
    <div>
      <div className="flex flex-col gap-2 mb-8">
        <h2 className="font-semibold text-3xl tracking-tight !mb-0">Billing</h2>
        <p className="text-muted-foreground text-base !mt-0">
          Your credit balance and purchase history.
        </p>
      </div>
      <PaymentList />
    </div>
  );
}
