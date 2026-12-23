import { useQuery } from "@tanstack/react-query";

import { fetchRadarSummary } from "../api/radar";
import { radarKeys } from "../radar/queryKeys";

// With the default `staleTime`, Inicio asks for the summary again every time it is opened.
export function useRadarSummary() {
  return useQuery({ queryKey: radarKeys.summary, queryFn: fetchRadarSummary, retry: false });
}
