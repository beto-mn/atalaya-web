import type { RadarFilters } from "./filters";

// Every radar query lives under the "radar" prefix; the lists of items under "items", one per
// set of filters.
export const radarKeys = {
  itemLists: ["radar", "items"] as const,
  items: (filters: RadarFilters) => ["radar", "items", filters] as const,
  sources: ["radar", "sources"] as const,
};
