import { useQuery } from "@tanstack/react-query";

import { fetchHealth } from "../api/health";

// How often the status is checked again while the page is open.
export const HEALTH_REFETCH_MS = 30_000;

export function useHealth() {
  // No retries: the status reports the failure right away instead of after the backoff. It is
  // checked every 30 s and when the tab comes back into view.
  return useQuery({
    queryKey: ["health"],
    queryFn: fetchHealth,
    retry: false,
    refetchInterval: HEALTH_REFETCH_MS,
    refetchOnWindowFocus: true,
  });
}
