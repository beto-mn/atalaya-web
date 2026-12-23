import type { RadarQuery } from "./filters";

// Every radar query lives under the "radar" prefix; the lists of items under "items", one per
// query (the filters, the section's state and the order).
export const radarKeys = {
  itemLists: ["radar", "items"] as const,
  items: (query: RadarQuery) => ["radar", "items", query] as const,
  sources: ["radar", "sources"] as const,
  summary: ["radar", "summary"] as const,
};
