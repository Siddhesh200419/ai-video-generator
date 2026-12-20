"use client";
import { SidebarProvider } from "@/components/ui/sidebar";
import React, { useEffect } from "react";
import AppSidebar from "./_components/AppSidebar";
import AppHeader from "./_components/AppHeader";
import { useAuthContext } from "../provider";
import { useRouter } from "next/navigation";

function DashboardProvider({ children }) {
  const { user } = useAuthContext();
  const router = useRouter();
  useEffect(() => {
    user && CheckedUserAuthenticated();
  }, [user]);

  useEffect(() => {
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
  }, [router]);

  const CheckedUserAuthenticated = () => {
    if (!user) {
      router.replace("/");
    }
  };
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
