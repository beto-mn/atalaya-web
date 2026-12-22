import { useMemo, useSyncExternalStore } from "react";

import { parseFilters, serializeFilters, type RadarFilters } from "./filters";

// `history.replaceState` does not fire `popstate`, so the writes of this hook tell the
// subscribers themselves. `popstate` covers back and forward.
const subscribers = new Set<() => void>();

function subscribe(onChange: () => void): () => void {
  subscribers.add(onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    subscribers.delete(onChange);
    window.removeEventListener("popstate", onChange);
  };
}

function getSearch(): string {
  return window.location.search;
}

function writeFilters(filters: RadarFilters): void {
  const params = serializeFilters(filters, new URLSearchParams(window.location.search));
  const search = params.size > 0 ? `?${params.toString()}` : "";
  // replaceState: changing a filter does not add an entry to the history.
  window.history.replaceState(
    window.history.state,
    "",
    `${window.location.pathname}${search}${window.location.hash}`,
  );
  subscribers.forEach((notify) => {
    notify();
  });
}

// The filters live in the URL, with no router: the history API is the only dependency.
export function useRadarFilters(): readonly [RadarFilters, (filters: RadarFilters) => void] {
  const search = useSyncExternalStore(subscribe, getSearch);
  const filters = useMemo(() => parseFilters(new URLSearchParams(search)), [search]);
  return [filters, writeFilters];
}
