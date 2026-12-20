"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { auth } from "@/config/firebaseConfig";
import { authedFetch } from "@/lib/authedFetch";

export function useCreditBalance(userId) {
  const [state, setState] = useState({ owner: null, credits: null, error: false });
  const requestVersion = useRef(0);

  const refreshCredits = useCallback(async () => {
    const version = ++requestVersion.current;
    const identity = auth.currentUser;
    if (!userId || !identity) return;
    try {
      const response = await authedFetch("/api/v1/users/me/credits", { cache: "no-store" });
      if (!response.ok) throw new Error("Balance unavailable");
      const data = await response.json();
      if (!Number.isInteger(data.credits)) throw new Error("Invalid balance");
      if (version === requestVersion.current && auth.currentUser === identity) {
        setState({ owner: userId, credits: data.credits, error: false });
      }
    } catch {
      if (version === requestVersion.current && auth.currentUser === identity) {
        // An unknown balance must not enable generation or appear as zero.
        setState({ owner: userId, credits: null, error: true });
      }
    }
  }, [userId]);

  useEffect(() => {
    refreshCredits();
    const refreshVisible = () => {
      if (!document.hidden) refreshCredits();
    };
    window.addEventListener("focus", refreshVisible);
    document.addEventListener("visibilitychange", refreshVisible);
    // Picks up refunds and changes from other tabs while this tab stays open.
    const timer = setInterval(refreshVisible, 30000);
    return () => {
      ++requestVersion.current;
      clearInterval(timer);
      window.removeEventListener("focus", refreshVisible);
      document.removeEventListener("visibilitychange", refreshVisible);
    };
  }, [refreshCredits]);

  return {
    credits: state.owner === userId ? state.credits : null,
    creditsError: state.owner === userId && state.error,
    refreshCredits,
  };
}
