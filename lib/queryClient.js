import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultQueryOptions: {
    staleTime: 0,
    gcTime: 5 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  },
});
