import React from "react";
import AccountOverview from "./_components/AccountOverview";

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-col gap-2 mb-8">
        <h2 className="font-semibold text-3xl tracking-tight !mb-0">Account</h2>
        <p className="text-muted-foreground text-base !mt-0">
          Your profile, video stats, and credit activity.
        </p>
      </div>
      <AccountOverview />
    </div>
  );
}

