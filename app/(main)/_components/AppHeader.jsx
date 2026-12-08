"use client";
import { useAuthContext } from "@/app/provider";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Coins, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import Link from "next/link";
import React from "react";
import { ModeToggle } from "@/components/mode-toggle";
import UserMenu from "@/components/UserMenu";
import { useCreationContext } from "@/_context/CreationContext";

function AppHeader() {
  const { user, credits, creditsError, refreshCredits } = useAuthContext();
  const { resetFormData } = useCreationContext();
  return (
    <div className="flex w-full items-center justify-between border-b border-border px-4 py-3 sm:px-6">
      <div className="flex items-center gap-2">
        <SidebarTrigger className="cursor-pointer" />
      </div>
      <div className="flex flex-wrap justify-end items-center gap-3">
        <div
          role="status"
          aria-label={
            creditsError
              ? "Credits unavailable"
              : credits === null
                ? "Checking credits"
                : `${credits} ${credits === 1 ? "credit" : "credits"} available`
          }
          className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3 ${
            credits === 0
              ? "border-destructive/30 bg-destructive/5 text-destructive"
              : "border-border bg-card text-foreground"
          }`}
        >
          {creditsError ? (
            <button
              type="button"
              onClick={refreshCredits}
              className="inline-flex items-center gap-2 text-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Retry credits
            </button>
          ) : credits === null ? (
            <>
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Checking…</span>
            </>
          ) : (
            <>
              <Coins aria-hidden="true" className={`size-4 ${credits === 0 ? "" : "text-primary"}`} />
              <span className="text-sm font-semibold tabular-nums">{credits}</span>
              <span className="text-xs text-muted-foreground">
                {credits === 1 ? "credit" : "credits"}
              </span>
            </>
          )}
        </div>
        <Link href="/script-step">
          <Button size="sm" className="gap-2 rounded-xl px-3.5 shadow-none" onClick={() => resetFormData()}>
            <Plus className="size-4" />
            Create new video
          </Button>
        </Link>
        <ModeToggle />
        <UserMenu user={user} />
      </div>
    </div>
  );
}

export default AppHeader;
