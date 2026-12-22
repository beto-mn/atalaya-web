import { useInfiniteQuery, type InfiniteData } from "@tanstack/react-query";

import { fetchRadarItems, type RadarItem, type RadarItemPage } from "../api/radar";
import type { RadarFilters } from "./filters";
import { radarKeys } from "./queryKeys";

// `total` counts the items that meet the filters and is the same in every page.
function selectItemsAndTotal(data: InfiniteData<RadarItemPage, string | null>): {
  items: RadarItem[];
  total: number;
} {
  return {
    items: data.pages.flatMap((page) => page.items),
    total: data.pages.at(-1)?.total ?? 0,
  };
}

// Pages of 50 by cursor: `fetchNextPage` asks for the page after `next_cursor`, and
// `hasNextPage` is false once core answers `next_cursor: null`.
export function useRadarItems(filters: RadarFilters) {
  return useInfiniteQuery({
    queryKey: radarKeys.items(filters),
    queryFn: ({ pageParam }) => fetchRadarItems(filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next_cursor,
    select: selectItemsAndTotal,
    // No retries, as in useHealth: the failure is reported right away.
    retry: false,
  });
}
