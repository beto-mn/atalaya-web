import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../api/errors";
import type { RadarFilters } from "./filters";
import {
  jsonResponse,
  NEXT_CURSOR,
  radarArticle,
  radarItem,
  radarPage,
  radarSource,
  stubFetch,
} from "./testData";
import { useRadarItems } from "./useRadarItems";
import { useRadarSources } from "./useRadarSources";
import { useUpdateRadarItem } from "./useUpdateRadarItem";

const NO_FILTERS: RadarFilters = { hitsOnly: false, sort: "recent" };
const MEXICO: RadarFilters = { market: "mx", hitsOnly: false, sort: "recent" };
const PAGE_SIZE = 50;

// One QueryClient for the whole hook, so a mutation and the lists it changes share a cache.
function renderWithClient<Result, Props = undefined>(
  callback: (props: Props) => Result,
  initialProps?: Props,
) {
  const queryClient = new QueryClient();
  return renderHook(callback, {
    initialProps: initialProps as Props,
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}

function itemNumber(number: number) {
  return radarItem({
    id: number.toString(16).padStart(32, "0"),
    title: `Example video ${number.toString()}`,
    url: `https://www.example.com/watch?v=${number.toString()}`,
  });
}

function items(from: number, count: number) {
  return Array.from({ length: count }, (_unused, index) => itemNumber(from + index));
}

describe("useRadarItems", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is pending until the first page arrives", () => {
    stubFetch(() => new Promise<Response>(() => undefined));

    const { result } = renderWithClient(() => useRadarItems(NO_FILTERS));

    expect(result.current.isPending).toBe(true);
  });

  it("loads pages of 50 by cursor until core answers with no next_cursor", async () => {
    const fetchMock = stubFetch((url) =>
      Promise.resolve(
        url.includes("cursor=")
          ? jsonResponse(radarPage(items(PAGE_SIZE, 20), null, 70))
          : jsonResponse(radarPage(items(0, PAGE_SIZE), NEXT_CURSOR, 70)),
      ),
    );
    const { result } = renderWithClient(() => useRadarItems(NO_FILTERS));

    await waitFor(() => {
      expect(result.current.data?.items).toHaveLength(PAGE_SIZE);
    });
    expect(result.current.data?.total).toBe(70);
    expect(result.current.hasNextPage).toBe(true);
    expect(fetchMock).toHaveBeenLastCalledWith("/api/radar/items");

    await act(async () => {
      await result.current.fetchNextPage();
    });

    expect(fetchMock).toHaveBeenLastCalledWith(
      `/api/radar/items?cursor=${encodeURIComponent(NEXT_CURSOR)}`,
    );
    await waitFor(() => {
      expect(result.current.data?.items).toHaveLength(70);
    });
    expect(result.current.data?.total).toBe(70);
    expect(result.current.hasNextPage).toBe(false);
  });

  it("has no next page when the first page is the only one", async () => {
    stubFetch(() => Promise.resolve(jsonResponse(radarPage([radarItem()], null, 1))));

    const { result } = renderWithClient(() => useRadarItems(NO_FILTERS));

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.hasNextPage).toBe(false);
    expect(result.current.data?.total).toBe(1);
  });

  it("is empty when no item meets the filters", async () => {
    stubFetch(() => Promise.resolve(jsonResponse(radarPage([], null, 0))));

    const { result } = renderWithClient(() => useRadarItems(NO_FILTERS));

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual({ items: [], total: 0 });
  });

  it("asks again, from the first page, when the filters change", async () => {
    const fetchMock = stubFetch((url) =>
      Promise.resolve(
        jsonResponse(
          url.includes("market=mx")
            ? radarPage([radarArticle()], null, 1)
            : radarPage([radarItem()], null, 1),
        ),
      ),
    );
    const { result, rerender } = renderWithClient(({ filters }) => useRadarItems(filters), {
      filters: NO_FILTERS,
    });
    await waitFor(() => {
      expect(result.current.data?.items[0]?.platform).toBe("youtube");
    });

    rerender({ filters: MEXICO });

    await waitFor(() => {
      expect(result.current.data?.items[0]?.platform).toBe("web");
    });
    expect(fetchMock).toHaveBeenLastCalledWith("/api/radar/items?market=mx");
  });

  it("reports the error code when core refuses", async () => {
    stubFetch(() => Promise.resolve(jsonResponse({ error_code: "validation_error" }, 422)));

    const { result } = renderWithClient(() => useRadarItems(NO_FILTERS));

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.error).toBeInstanceOf(ApiError);
    expect((result.current.error as ApiError).errorCode).toBe("validation_error");
  });

  it("does not retry a failed request", async () => {
    const fetchMock = stubFetch(() =>
      Promise.resolve(jsonResponse({ error_code: "internal_error" }, 500)),
    );

    const { result } = renderWithClient(() => useRadarItems(NO_FILTERS));

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("useRadarSources", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is pending until the sources arrive", () => {
    stubFetch(() => new Promise<Response>(() => undefined));

    const { result } = renderWithClient(() => useRadarSources());

    expect(result.current.isPending).toBe(true);
  });

  it("returns the sources", async () => {
    const sources = [radarSource(), radarSource({ id: "other_channel", name: "Other Channel" })];
    stubFetch(() => Promise.resolve(jsonResponse(sources)));

    const { result } = renderWithClient(() => useRadarSources());

    await waitFor(() => {
      expect(result.current.data).toEqual(sources);
    });
  });

  it.each(["sources_missing", "sources_invalid"])(
    "reports %s without retrying",
    async (errorCode) => {
      const fetchMock = stubFetch(() =>
        Promise.resolve(jsonResponse({ error_code: errorCode }, 503)),
      );

      const { result } = renderWithClient(() => useRadarSources());

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });
      expect((result.current.error as ApiError).errorCode).toBe(errorCode);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );
});

describe("useUpdateRadarItem", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const target = itemNumber(2);
  const lists: Record<string, unknown> = {
    "/api/radar/items": radarPage([itemNumber(1), target, itemNumber(3)], null, 3),
    "/api/radar/items?market=mx": radarPage([target, radarArticle()], null, 2),
  };

  // Core answers the lists right away. A PATCH stays open until the test answers it, so the
  // test can look at the cache while the request is in flight.
  function stubCore(extraLists: Record<string, unknown> = {}) {
    const pendingPatches: ((response: Response) => void)[] = [];
    const fetchMock = stubFetch((url, init) => {
      if (init?.method === "PATCH") {
        return new Promise<Response>((resolve) => {
          pendingPatches.push(resolve);
        });
      }
      const body = { ...lists, ...extraLists }[url];
      return Promise.resolve(body === undefined ? jsonResponse({}, 500) : jsonResponse(body));
    });
    async function answerPatch(response: Response) {
      await waitFor(() => {
        expect(pendingPatches).toHaveLength(1);
      });
      pendingPatches.shift()?.(response);
    }
    return { fetchMock, answerPatch };
  }

  // The list with no filters and the one of Mexico, both mounted, plus the mutation. The fields
  // are read here, while rendering, because a result only re-renders for the fields it was read
  // for.
  function renderRadar() {
    return renderWithClient(() => {
      const all = useRadarItems(NO_FILTERS);
      const mexico = useRadarItems(MEXICO);
      const update = useUpdateRadarItem();
      return {
        all: { data: all.data, isSuccess: all.isSuccess, fetchNextPage: all.fetchNextPage },
        mexico: { data: mexico.data, isSuccess: mexico.isSuccess },
        update: {
          mutate: update.mutate,
          isPending: update.isPending,
          isSuccess: update.isSuccess,
          isError: update.isError,
          error: update.error,
        },
      };
    });
  }

  async function renderLoadedRadar(extraLists: Record<string, unknown> = {}) {
    const core = stubCore(extraLists);
    const rendered = renderRadar();
    await waitFor(() => {
      expect(rendered.result.current.all.isSuccess).toBe(true);
      expect(rendered.result.current.mexico.isSuccess).toBe(true);
    });
    return { ...core, ...rendered };
  }

  function listFetches(fetchMock: ReturnType<typeof stubCore>["fetchMock"]) {
    return fetchMock.mock.calls.filter(([url]) => !url.includes(target.id));
  }

  it("shows the new state before core answers, then keeps what core returns without asking again", async () => {
    const { fetchMock, answerPatch, result } = await renderLoadedRadar();
    const listRequests = listFetches(fetchMock).length;

    act(() => {
      result.current.update.mutate({ id: target.id, changes: { state: "idea" } });
    });

    await waitFor(() => {
      expect(result.current.all.data?.items[1]?.state).toBe("idea");
    });
    expect(result.current.update.isPending).toBe(true);

    // Core answers with a note that another client saved, so the item differs from the cache.
    const saved = { ...target, state: "idea" as const, note: "Hook for the next video." };
    await act(async () => {
      await answerPatch(jsonResponse(saved));
    });
    await waitFor(() => {
      expect(result.current.update.isSuccess).toBe(true);
    });

    expect(result.current.all.data?.items[1]).toEqual(saved);
    // The item stays in the list: the lists are not fetched again.
    expect(listFetches(fetchMock)).toHaveLength(listRequests);
    expect(fetchMock).toHaveBeenCalledWith(`/api/radar/items/${target.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ state: "idea" }),
    });
  });

  it("changes only that item, in every page and in every list in the cache", async () => {
    const { answerPatch, result } = await renderLoadedRadar({
      "/api/radar/items": radarPage([itemNumber(1), target], NEXT_CURSOR, 3),
      [`/api/radar/items?cursor=${encodeURIComponent(NEXT_CURSOR)}`]: radarPage(
        [itemNumber(3)],
        null,
        3,
      ),
    });
    await act(async () => {
      await result.current.all.fetchNextPage();
    });
    await waitFor(() => {
      expect(result.current.all.data?.items).toHaveLength(3);
    });

    act(() => {
      result.current.update.mutate({ id: target.id, changes: { state: "discarded" } });
    });

    await waitFor(() => {
      expect(result.current.all.data?.items[1]?.state).toBe("discarded");
    });
    expect(result.current.mexico.data?.items[0]?.state).toBe("discarded");
    expect(result.current.all.data?.items[0]?.state).toBe("unreviewed");
    expect(result.current.all.data?.items[2]?.state).toBe("unreviewed");
    expect(result.current.mexico.data?.items[1]?.state).toBe("unreviewed");
    await act(async () => {
      await answerPatch(jsonResponse({ ...target, state: "discarded" }));
    });
  });

  it("puts every list back as it was when core refuses", async () => {
    const { answerPatch, fetchMock, result } = await renderLoadedRadar();
    const before = [result.current.all.data, result.current.mexico.data];
    const listRequests = listFetches(fetchMock).length;

    act(() => {
      result.current.update.mutate({ id: target.id, changes: { state: "idea", note: "Maybe." } });
    });
    await waitFor(() => {
      expect(result.current.all.data?.items[1]?.state).toBe("idea");
    });
    await act(async () => {
      await answerPatch(jsonResponse({ error_code: "internal_error" }, 500));
    });
    await waitFor(() => {
      expect(result.current.update.isError).toBe(true);
    });

    expect([result.current.all.data, result.current.mexico.data]).toEqual(before);
    expect(result.current.all.data?.items[1]?.note).toBeNull();
    expect((result.current.update.error as ApiError).errorCode).toBe("internal_error");
    expect(listFetches(fetchMock)).toHaveLength(listRequests);
  });

  it("puts the item back when core says it does not exist", async () => {
    const { answerPatch, result } = await renderLoadedRadar();

    act(() => {
      result.current.update.mutate({ id: target.id, changes: { state: "idea" } });
    });
    await waitFor(() => {
      expect(result.current.all.data?.items[1]?.state).toBe("idea");
    });
    await act(async () => {
      await answerPatch(jsonResponse({ error_code: "not_found" }, 404));
    });
    await waitFor(() => {
      expect(result.current.update.isError).toBe(true);
    });

    expect(result.current.all.data?.items[1]?.state).toBe("unreviewed");
    expect((result.current.update.error as ApiError).errorCode).toBe("not_found");
  });

  it.each([
    ["sets the note and leaves the state", { note: "New note." }, "New note.", "unreviewed"],
    ["erases the note when it is empty", { note: "" }, null, "unreviewed"],
    ["erases the note when it is null", { note: null }, null, "unreviewed"],
    ["sets the state and leaves the note", { state: "idea" as const }, "Old note.", "idea"],
  ])("%s", async (_name, changes, note, state) => {
    const { answerPatch, result } = await renderLoadedRadar({
      "/api/radar/items": radarPage([{ ...target, note: "Old note." }], null, 1),
    });

    act(() => {
      result.current.update.mutate({ id: target.id, changes });
    });

    await waitFor(() => {
      expect(result.current.all.data?.items[0]).toMatchObject({ note, state });
    });
    await act(async () => {
      await answerPatch(jsonResponse({ ...target, note, state }));
    });
  });

  it("leaves the lists alone when the item is not in them", async () => {
    const { answerPatch, result } = await renderLoadedRadar();
    const before = result.current.all.data;

    act(() => {
      result.current.update.mutate({
        id: "ffffffffffffffffffffffffffffffff",
        changes: { state: "idea" },
      });
    });
    await waitFor(() => {
      expect(result.current.update.isPending).toBe(true);
    });

    expect(result.current.all.data).toEqual(before);
    await act(async () => {
      await answerPatch(jsonResponse({ error_code: "not_found" }, 404));
    });
  });
});
