import {
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";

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

// Edits of each item, per QueryClient so every instance of the hook shares them: `latest` is the
// number of the newest edit and `pending` how many have not answered yet. The entry is deleted
// only when none is pending: an older edit that fails after a newer one succeeded must still see
// that a newer one exists.
type ItemEdits = Map<string, { latest: number; pending: number }>;
const editsByClient = new WeakMap<QueryClient, ItemEdits>();

function editsOf(queryClient: QueryClient) {
  const edits = editsByClient.get(queryClient) ?? (new Map() as ItemEdits);
  editsByClient.set(queryClient, edits);
  return edits;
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
// The rollback restores only the edited item, and only if no newer edit of it has started.
// Known limit: if two overlapping edits of the same item both fail, the rejected value of the
// first stays visible until the list is fetched again.
export function useUpdateRadarItem() {
  const queryClient = useQueryClient();

  function isLatestEdit(id: string, sequence: number) {
    return sequence === editsOf(queryClient).get(id)?.latest;
  }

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
      const itemEdits = editsOf(queryClient);
      const entry = itemEdits.get(id) ?? { latest: 0, pending: 0 };
      entry.latest += 1;
      entry.pending += 1;
      itemEdits.set(id, entry);
      const previousItems: { queryKey: QueryKey; previous: RadarItem }[] = [];
      for (const [queryKey, data] of queryClient.getQueriesData<ItemsData>({
        queryKey: radarKeys.itemLists,
      })) {
        const previous = data?.pages.flatMap((page) => page.items).find((other) => other.id === id);
        if (previous === undefined) continue;
        const optimistic = applyChanges(previous, changes);
        queryClient.setQueryData<ItemsData>(queryKey, (current) =>
          current === undefined ? current : mapItem(current, id, () => optimistic),
        );
        previousItems.push({ queryKey, previous });
      }
      return { sequence: entry.latest, previousItems };
    },
    onError: (_error, { id }, context) => {
      if (context === undefined || !isLatestEdit(id, context.sequence)) return;
      context.previousItems.forEach(({ queryKey, previous }) => {
        queryClient.setQueryData<ItemsData>(queryKey, (data) =>
          data === undefined ? data : mapItem(data, id, () => previous),
        );
      });
    },
    onSuccess: (updated, { id }, context) => {
      // A newer edit of the item is still open: its own answer will show core's value.
      if (isLatestEdit(id, context.sequence)) updateCachedItem(updated.id, () => updated);
    },
    onSettled: (_data, _error, { id }) => {
      const itemEdits = editsOf(queryClient);
      const entry = itemEdits.get(id);
      if (entry === undefined) return;
      entry.pending -= 1;
      if (entry.pending === 0) itemEdits.delete(id);
    },
  });
}
