"use client";
import { useAuthContext } from "@/app/provider";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";
import React from "react";
import { ModeToggle } from "@/components/mode-toggle";
import UserMenu from "@/components/UserMenu";
import { useCreationContext } from "@/_context/CreationContext";

function AppHeader() {
  const { user } = useAuthContext();
  const { resetFormData } = useCreationContext();
  return (
    <div className="flex w-full items-center justify-between border-b border-border px-4 py-3 sm:px-6">
      <div className="flex items-center gap-2">
        <SidebarTrigger className="cursor-pointer" />
      </div>
      <div className="flex items-center gap-3">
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
