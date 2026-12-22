import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";

import {
  updateRadarItem,
  type RadarItem,
  type RadarItemChanges,
  type RadarItemPage,
} from "../api/radar";
import { radarKeys } from "./queryKeys";

type ItemsData = InfiniteData<RadarItemPage, string | null>;

interface Update {
  id: string;
  changes: RadarItemChanges;
}

// What core stores for the same changes: a note that is empty or `null` is erased.
function applyChanges(item: RadarItem, { state, note }: RadarItemChanges): RadarItem {
  return {
    ...item,
    state: state ?? item.state,
    note: note === undefined ? item.note : note === "" ? null : note,
  };
}

function mapItem(data: ItemsData, id: string, change: (item: RadarItem) => RadarItem): ItemsData {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map((item) => (item.id === id ? change(item) : item)),
    })),
  };
}

// Saves the state and the note of an item. The item changes in every cached list at once, and
// goes back to what it was if core refuses. The lists are not refetched afterwards: the item
// stays where it is, with its new state.
export function useUpdateRadarItem() {
  const queryClient = useQueryClient();

  function updateCachedItem(id: string, change: (item: RadarItem) => RadarItem) {
    queryClient.setQueriesData<ItemsData>({ queryKey: radarKeys.itemLists }, (data) =>
      data === undefined ? data : mapItem(data, id, change),
    );
  }

  return useMutation({
    mutationFn: ({ id, changes }: Update) => updateRadarItem(id, changes),
    onMutate: async ({ id, changes }) => {
      // A fetch that is still running would overwrite the change when it ends.
      await queryClient.cancelQueries({ queryKey: radarKeys.itemLists });
      const previous = queryClient.getQueriesData<ItemsData>({ queryKey: radarKeys.itemLists });
      updateCachedItem(id, (item) => applyChanges(item, changes));
      return { previous };
    },
    onError: (_error, _update, context) => {
      context?.previous.forEach(([queryKey, data]) => {
        queryClient.setQueryData(queryKey, data);
      });
    },
    onSuccess: (updated) => {
      updateCachedItem(updated.id, () => updated);
    },
  });
}
