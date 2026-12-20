"use client";
import { SidebarProvider } from "@/components/ui/sidebar";
import React, { useEffect } from "react";
import { Loader2 } from "lucide-react";
import AppSidebar from "./_components/AppSidebar";
import AppHeader from "./_components/AppHeader";
import { useAuthContext } from "../provider";
import { useRouter } from "next/navigation";

function DashboardProvider({ children }) {
  const { user } = useAuthContext();
  const router = useRouter();

  useEffect(() => {
    if (user === null) {
      router.replace("/log-in");
    }
  }, [user, router]);

  useEffect(() => {
    if (!user) return;
    [
      "/script-step",
      "/voice-step",
      "/theme-step",
      "/captions-step",
      "/review-step",
      "/dashboard",
      "/my-videos",
      "/video-result",
      "/billing",
      "/account",
    ].forEach((route) => router.prefetch(route));
  }, [user, router]);

  if (user === undefined || user === null) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center bg-background text-foreground">
        <Loader2
          aria-label="Loading workspace"
          className="size-6 animate-spin text-primary"
        />
      </div>
    );
  }

  return (
    <SidebarProvider className="studio-app bg-background text-foreground">
      <AppSidebar />
      <div className="flex min-h-svh w-full min-w-0 flex-col bg-background">
        <AppHeader />
        <div className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</div>
      </div>
    </SidebarProvider>
  );
}

export default DashboardProvider;
