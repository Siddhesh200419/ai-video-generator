"use client";

import { useQuery } from "@tanstack/react-query";
import { auth } from "@/config/firebaseConfig";
import { authedFetch } from "@/lib/authedFetch";

async function fetchCredits(userId) {
  const identity = auth.currentUser;
  if (!userId || !identity) return null;
  const response = await authedFetch("/api/v1/users/me/credits", {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Balance unavailable");
  const data = await response.json();
  if (!Number.isInteger(data.credits)) throw new Error("Invalid balance");
  return data.credits;
}

export function useCreditBalance(userId) {
  const query = useQuery({
    queryKey: ["credits", userId],
    queryFn: () => fetchCredits(userId),
    enabled: Boolean(userId && auth.currentUser),
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    staleTime: 0,
    retry: 1,
    ssr: false,
  });

  const credits =
    query.data !== undefined && query.data !== null ? query.data : null;
  const creditsError = query.isError && !query.isFetching;

  return {
    credits,
    creditsError,
    refreshCredits: query.refetch,
  };
}
