import type { InfiniteData } from "@tanstack/react-query";

import type { RadarItem, RadarItemPage } from "../api/radar";

export type ItemsData = InfiniteData<RadarItemPage, string | null>;

// Puts `item` first in a cached list, and adds `totalChange` to its total (the same in every
// page). An item the list already has is left where it is, so doing it twice changes nothing.
export function prependItem(data: ItemsData, item: RadarItem, totalChange: number): ItemsData {
  const [first, ...rest] = data.pages;
  const alreadyThere = data.pages.some((page) => page.items.some((other) => other.id === item.id));
  if (first === undefined || alreadyThere) {
    return data;
  }
  return {
    ...data,
    pages: [
      { ...first, items: [item, ...first.items], total: first.total + totalChange },
      ...rest.map((page) => ({ ...page, total: page.total + totalChange })),
    ],
  };
}
