import { useInfiniteQuery, type InfiniteData } from "@tanstack/react-query";

import { fetchRadarItems, type RadarItem, type RadarItemPage } from "../api/radar";
import { systemClock, type Clock } from "./clock";
import { requestOf, type RadarQuery } from "./filters";
import { radarKeys } from "./queryKeys";

// `total` counts the items that meet the filters and is the same in every page. An item that two
// pages have (one put first by a capture or by "Ver elemento", and the same one in a later page)
// is listed once, where it first appears.
function selectItemsAndTotal(data: InfiniteData<RadarItemPage, string | null>): {
  items: RadarItem[];
  total: number;
} {
  const seen = new Set<string>();
  return {
    items: data.pages
      .flatMap((page) => page.items)
      .filter((item) => {
        if (seen.has(item.id)) {
          return false;
        }
        seen.add(item.id);
        return true;
      }),
    total: data.pages.at(-1)?.total ?? 0,
  };
}

// Pages of 50 by cursor: `fetchNextPage` asks for the page after `next_cursor`, and
// `hasNextPage` is false once core answers `next_cursor: null`. The clock gives the `since` of
// each request, so the date preset of the query always looks back from the moment of the fetch.
export function useRadarItems(query: RadarQuery, clock: Clock = systemClock, enabled = true) {
  return useInfiniteQuery({
    queryKey: radarKeys.items(query),
    queryFn: ({ pageParam }) => fetchRadarItems(requestOf(query, clock()), pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next_cursor,
    select: selectItemsAndTotal,
    enabled,
    // No retries, as in useHealth: the failure is reported right away.
    retry: false,
  });
}
