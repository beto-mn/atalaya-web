import { useQuery } from "@tanstack/react-query";

import { fetchHealth } from "../api/health";

export function useHealth() {
  // No retries: the page reports the failure right away instead of after the backoff.
  return useQuery({ queryKey: ["health"], queryFn: fetchHealth, retry: false });
}
