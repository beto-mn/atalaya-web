import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";

import { fetchRadarItem, type RadarItem } from "../api/radar";
import type { RadarQuery } from "./filters";
import { prependItem, type ItemsData } from "./prependItem";
import { radarKeys } from "./queryKeys";

interface RevealOptions {
  // The item to show, or null when none is asked for.
  id: string | null;
  // The list that must show it; keep the object between renders, or the request starts again.
  query: RadarQuery;
  // What that list has loaded, once it has loaded; the item may be in a page that is not.
  items: readonly RadarItem[] | undefined;
  // `GET /api/radar/items/{id}` failed, for example with a 404 when the item no longer exists.
  onFailed: (error: unknown) => void;
}

// "Ver elemento" of a duplicate capture: once the list has loaded, an item that it does not have
// is asked for by its id and put first in the list, where it stays until the next load.
export function useRevealItem({ id, query, items, onFailed }: RevealOptions) {
  const queryClient = useQueryClient();
  const fail = useEffectEvent(onFailed);
  const loaded = items !== undefined;
  const present = items?.some((item) => item.id === id) ?? false;

  useEffect(() => {
    if (id === null || !loaded || present) {
      return;
    }
    let current = true;
    fetchRadarItem(id).then(
      (item) => {
        if (current) {
          queryClient.setQueryData<ItemsData>(radarKeys.items(query), (data) =>
            data === undefined ? data : prependItem(data, item, 0),
          );
        }
      },
      (error: unknown) => {
        if (current) {
          fail(error);
        }
      },
    );
    return () => {
      current = false;
    };
  }, [id, loaded, present, query, queryClient]);
}
