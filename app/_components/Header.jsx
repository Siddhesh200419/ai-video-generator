"use client";
import { Button } from "@/components/ui/button";
import React from "react";
import { useAuthContext } from "../provider";
import Link from "next/link";
import { ModeToggle } from "@/components/mode-toggle";
import UserMenu from "@/components/UserMenu";

function Header() {
  const { user } = useAuthContext();
  return (
    <header className="landing-header sticky z-50 top-0">
      <div className="landing-nav-shell flex justify-between items-center">
      <Link href="/" className="landing-wordmark font-bold text-foreground text-xl tracking-tight">
        ReelForge
      </Link>
      <nav className="flex items-center gap-3 xl:gap-6">
        <a
          href="#features"
          className="font-medium text-muted-foreground text-sm hover:text-foreground hidden lg:block"
        >
          Features
        </a>
        <a
          href="#how-it-works"
          className="font-medium text-muted-foreground text-sm hover:text-foreground hidden lg:block"
        >
          How it works
        </a>
        <a
          href="#styles"
          className="font-medium text-muted-foreground text-sm hover:text-foreground hidden lg:block"
        >
          Styles
        </a>
        <a
          href="#voices"
          className="font-medium text-muted-foreground text-sm hover:text-foreground hidden lg:block"
        >
          Voices
        </a>
        <a
          href="#examples"
          className="font-medium text-muted-foreground text-sm hover:text-foreground hidden lg:block"
        >
          Examples
        </a>
        <ModeToggle />
        {!user ? (
          <div className="flex items-center gap-3">
            <Link
              href="/log-in"
              className="font-medium text-muted-foreground text-sm hover:text-foreground hidden sm:block"
            >
              Log in
            </Link>
            <Link href="/sign-up">
              <span className="font-semibold rounded-full bg-primary text-primary-foreground text-sm px-5 py-2.5 hover:bg-accent hover:text-accent-foreground cursor-pointer transition-colors">
                Start creating
              </span>
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-3.5">
            <Link href="/dashboard">
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-foreground"
              >
                Dashboard
              </Button>
            </Link>
            <UserMenu user={user} />
          </div>
        )}
      </nav>
      </div>
    </header>
  );
}

export default Header;
