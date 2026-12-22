import { useQuery } from "@tanstack/react-query";

import { fetchRadarSources } from "../api/radar";
import { radarKeys } from "./queryKeys";

export function useRadarSources() {
  return useQuery({ queryKey: radarKeys.sources, queryFn: fetchRadarSources, retry: false });
}
