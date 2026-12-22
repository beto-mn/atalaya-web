import { useMutation, useQueryClient } from "@tanstack/react-query";

import { captureRadarItem, type RadarItem } from "../api/radar";
import type { RadarQuery } from "./filters";
import { prependItem, type ItemsData } from "./prependItem";
import { radarKeys } from "./queryKeys";

// Whether the list of `query` would have the new item if it were asked for again. The item is
// unreviewed, has no market, account or format, and has not performed (`outlier_ratio` null), so
// a filter on any of those leaves it out. Its date is the capture, so no date range does.
function wouldInclude(query: RadarQuery, item: RadarItem): boolean {
  return (
    (query.state === undefined || query.state === "unreviewed") &&
    query.market === undefined &&
    query.account === undefined &&
    query.format === undefined &&
    !query.hitsOnly &&
    (query.platform === undefined || query.platform === item.platform)
  );
}

// Captures a link by hand. The new item goes first in the cached lists that would show it, and
// their total goes up by one, so the bar's counts do too. The lists are not asked for again: the
// item stays at the top, whatever the order, until the next load.
// Known limit: a list whose fetch is already in flight when the capture ends can come back
// without the item.
export function useCaptureRadarItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: captureRadarItem,
    onSuccess: (item) => {
      queryClient.setQueriesData<ItemsData>(
        {
          queryKey: radarKeys.itemLists,
          // Only `radarKeys.items` creates keys under this prefix: its third part is the query.
          predicate: ({ queryKey }) => wouldInclude(queryKey[2] as RadarQuery, item),
        },
        (data) => (data === undefined ? data : prependItem(data, item, 1)),
      );
    },
  });
}
