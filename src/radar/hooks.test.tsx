import { QueryClient, QueryClientProvider, useIsMutating } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../api/errors";
import { queryOf, type RadarFilters, type RadarQuery } from "./filters";
import {
  jsonResponse,
  manualItem,
  NEXT_CURSOR,
  radarArticle,
  radarItem,
  radarPage,
  radarSource,
  stubFetch,
} from "./testData";
import { useCaptureRadarItem } from "./useCaptureRadarItem";
import { useRadarCounts } from "./useRadarCounts";
import { useRadarItems } from "./useRadarItems";
import { useRadarSources } from "./useRadarSources";
import { useUpdateRadarItem } from "./useUpdateRadarItem";

// `all` sends no `since`, so the requests of these tests have no date in them.
const NO_FILTERS: RadarQuery = { datePreset: "all", hitsOnly: false, sort: "recent" };
const MEXICO: RadarQuery = { ...NO_FILTERS, market: "mx" };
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

  it("lists an item once when two pages have it, at its first place", async () => {
    stubFetch((url) =>
      Promise.resolve(
        url.includes("cursor=")
          ? jsonResponse(radarPage([itemNumber(2), itemNumber(3)], null, 3))
          : jsonResponse(radarPage([itemNumber(1), itemNumber(2)], NEXT_CURSOR, 3)),
      ),
    );
    const { result } = renderWithClient(() => useRadarItems(NO_FILTERS));
    await waitFor(() => {
      expect(result.current.data?.items).toHaveLength(2);
    });

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => {
      expect(result.current.data?.items.map((item) => item.title)).toEqual([
        "Example video 1",
        "Example video 2",
        "Example video 3",
      ]);
    });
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

describe("useRadarItems with a date preset", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const LAST_WEEK: RadarQuery = { datePreset: "7d", hitsOnly: false, sort: "recent" };

  it("asks for the since that the clock gives, and a newer one on the next request", async () => {
    let now = new Date("2026-12-22T15:30:00.000Z");
    const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(radarPage([], null, 0))));
    const { result } = renderWithClient(() => useRadarItems(LAST_WEEK, () => now));
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    now = new Date("2026-12-22T16:30:00.000Z");
    await act(async () => {
      await result.current.refetch();
    });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `/api/radar/items?since=${encodeURIComponent("2026-12-15T15:30:00.000Z")}`,
      `/api/radar/items?since=${encodeURIComponent("2026-12-15T16:30:00.000Z")}`,
    ]);
  });
});

describe("useRadarCounts", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const FILTERS: RadarFilters = {
    section: "new",
    market: "mx",
    datePreset: "all",
    hitsOnly: false,
    sort: "hits",
  };
  const TOTALS: Record<string, number> = { unreviewed: 138, idea: 12, discarded: 92 };
  const clock = () => new Date("2026-12-22T15:30:00.000Z");

  it("takes the total of one request per section, under the filters", async () => {
    const fetchMock = stubFetch((url) => {
      const state = new URL(url, "http://localhost").searchParams.get("state");
      return Promise.resolve(jsonResponse(radarPage([], null, TOTALS[state ?? ""] ?? 242)));
    });

    const { result } = renderWithClient(() => useRadarCounts(FILTERS, clock));

    expect(result.current).toEqual({
      new: "pending",
      ideas: "pending",
      discarded: "pending",
      all: "pending",
    });
    await waitFor(() => {
      expect(result.current).toEqual({ new: 138, ideas: 12, discarded: 92, all: 242 });
    });
    // The order does not change a total, so every request has the default of its section:
    // priority for Nuevos, the recent one (core's, not sent) for the rest.
    expect(fetchMock.mock.calls.map(([url]) => url).toSorted()).toEqual([
      "/api/radar/items?market=mx",
      "/api/radar/items?market=mx&state=discarded",
      "/api/radar/items?market=mx&state=idea",
      "/api/radar/items?market=mx&state=unreviewed&sort=priority",
    ]);
  });

  it("marks the count of a failed request as failed and keeps the others", async () => {
    stubFetch((url) =>
      Promise.resolve(
        url.includes("state=idea")
          ? jsonResponse({ error_code: "internal_error" }, 500)
          : jsonResponse(radarPage([], null, 5)),
      ),
    );

    const { result } = renderWithClient(() => useRadarCounts(FILTERS, clock));

    await waitFor(() => {
      expect(result.current.new).toBe(5);
    });
    expect(result.current).toEqual({ new: 5, ideas: "failed", discarded: 5, all: 5 });
  });

  it("shares the request with the list of the active section when the order is the same", async () => {
    const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(radarPage([], null, 3))));
    const priority: RadarFilters = { ...FILTERS, sort: "priority" };

    const { result } = renderWithClient(() => ({
      counts: useRadarCounts(priority, clock),
      list: useRadarItems(queryOf(priority, "new"), clock),
    }));

    await waitFor(() => {
      expect(result.current.counts.all).toBe(3);
    });
    await waitFor(() => {
      expect(result.current.list.isSuccess).toBe(true);
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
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
    const pendingPatches: { request: string; resolve: (response: Response) => void }[] = [];
    const fetchMock = stubFetch((url, init) => {
      if (init?.method === "PATCH") {
        return new Promise<Response>((resolve) => {
          const body = typeof init.body === "string" ? init.body : "";
          pendingPatches.push({ request: `${url} ${body}`, resolve });
        });
      }
      const body = { ...lists, ...extraLists }[url];
      return Promise.resolve(body === undefined ? jsonResponse({}, 500) : jsonResponse(body));
    });
    // Answers the open PATCH whose url or body contains `part` (an item id or a sent state), or
    // the first open one when no part is given.
    async function answerPatch(response: Response, part?: string) {
      const isWanted = (patch: { request: string }) =>
        part === undefined || patch.request.includes(part);
      await waitFor(() => {
        expect(pendingPatches.some(isWanted)).toBe(true);
      });
      const [patch] = pendingPatches.splice(pendingPatches.findIndex(isWanted), 1);
      patch?.resolve(response);
    }
    // Answers the PATCH that was opened last.
    async function answerNewestPatch(response: Response) {
      await waitFor(() => {
        expect(pendingPatches.length).toBeGreaterThan(0);
      });
      pendingPatches.pop()?.resolve(response);
    }
    return { fetchMock, answerPatch, answerNewestPatch };
  }

  // The list with no filters and the one of Mexico, both mounted, plus the mutation. The fields
  // are read here, while rendering, because a result only re-renders for the fields it was read
  // for.
  function renderRadar() {
    return renderWithClient(() => {
      const all = useRadarItems(NO_FILTERS);
      const mexico = useRadarItems(MEXICO);
      const update = useUpdateRadarItem();
      const mutating = useIsMutating();
      return {
        mutating,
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

  it.each(["before", "after"])(
    "keeps the edit of another item when an edit fails %s the other one succeeds",
    async (when) => {
      const { answerPatch, result } = await renderLoadedRadar();
      const failing = itemNumber(1);
      const succeeding = target;
      const states = () => result.current.all.data?.items.map((item) => item.state);

      act(() => {
        result.current.update.mutate({ id: failing.id, changes: { state: "idea" } });
        result.current.update.mutate({ id: succeeding.id, changes: { state: "discarded" } });
      });
      await waitFor(() => {
        expect(states()).toEqual(["idea", "discarded", "unreviewed"]);
      });

      const fail = () =>
        answerPatch(jsonResponse({ error_code: "internal_error" }, 500), failing.id);
      const succeed = () =>
        answerPatch(jsonResponse({ ...succeeding, state: "discarded" }), succeeding.id);
      await act(async () => {
        if (when === "before") {
          await fail();
          await succeed();
        } else {
          await succeed();
          await fail();
        }
      });

      await waitFor(() => {
        expect(states()).toEqual(["unreviewed", "discarded", "unreviewed"]);
      });
      expect(result.current.mexico.data?.items[0]?.state).toBe("discarded");
    },
  );

  it("keeps what core returned for the second edit of an item when the first edit fails later", async () => {
    const { answerPatch, result } = await renderLoadedRadar();
    const savedByCore = { ...target, state: "discarded" as const, note: "Saved by core." };

    act(() => {
      result.current.update.mutate({ id: target.id, changes: { state: "idea" } });
      result.current.update.mutate({ id: target.id, changes: { state: "discarded" } });
    });
    await waitFor(() => {
      expect(result.current.all.data?.items[1]?.state).toBe("discarded");
    });

    await act(async () => {
      await answerPatch(jsonResponse(savedByCore), '"discarded"');
    });
    await waitFor(() => {
      expect(result.current.all.data?.items[1]).toEqual(savedByCore);
    });
    await act(async () => {
      await answerPatch(jsonResponse({ error_code: "internal_error" }, 500), '"idea"');
    });
    // The hook reports only its last mutation, which succeeded: wait for every mutation to end.
    await waitFor(() => {
      expect(result.current.mutating).toBe(0);
    });

    expect(result.current.all.data?.items[1]).toEqual(savedByCore);
    expect(result.current.mexico.data?.items[0]).toEqual(savedByCore);
  });

  it("keeps what core returned for the second edit of an item when both edits have the same values", async () => {
    const { answerNewestPatch, answerPatch, fetchMock, result } = await renderLoadedRadar();
    const savedByCore = { ...target, state: "idea" as const, note: "Saved by core." };

    act(() => {
      result.current.update.mutate({ id: target.id, changes: { state: "idea" } });
      result.current.update.mutate({ id: target.id, changes: { state: "idea" } });
    });
    await waitFor(() => {
      expect(result.current.all.data?.items[1]?.state).toBe("idea");
    });

    // Both requests are the same: the second one is answered first, then the first one fails.
    await waitFor(() => {
      expect(fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH")).toHaveLength(2);
    });
    await act(async () => {
      await answerNewestPatch(jsonResponse(savedByCore));
      await answerPatch(jsonResponse({ error_code: "internal_error" }, 500));
    });
    // The hook reports only its last mutation, which succeeded: wait for every mutation to end.
    await waitFor(() => {
      expect(result.current.mutating).toBe(0);
    });

    expect(result.current.all.data?.items[1]).toEqual(savedByCore);
  });

  it("does not undo a newer edit that started after another edit of the item was answered", async () => {
    const { answerPatch, result } = await renderLoadedRadar();
    const savedByCore = { ...target, state: "discarded" as const, note: "Saved by core." };

    act(() => {
      result.current.update.mutate({ id: target.id, changes: { state: "idea" } });
      result.current.update.mutate({ id: target.id, changes: { state: "discarded" } });
    });
    await waitFor(() => {
      expect(result.current.all.data?.items[1]?.state).toBe("discarded");
    });
    await act(async () => {
      await answerPatch(jsonResponse(savedByCore), '"discarded"');
    });
    await waitFor(() => {
      expect(result.current.update.isSuccess).toBe(true);
    });
    act(() => {
      result.current.update.mutate({ id: target.id, changes: { note: "Third." } });
    });
    await waitFor(() => {
      expect(result.current.all.data?.items[1]?.note).toBe("Third.");
    });

    await act(async () => {
      await answerPatch(jsonResponse({ error_code: "internal_error" }, 500), '"idea"');
    });
    // The edit that fails has ended; the third one is still open.
    await waitFor(() => {
      expect(result.current.mutating).toBe(1);
    });

    expect(result.current.all.data?.items[1]).toMatchObject({ state: "discarded", note: "Third." });
  });

  it("shows the newest edit while the older one is answered, then what core returned for it", async () => {
    const { answerPatch, result } = await renderLoadedRadar();
    const savedByCoreForA = {
      ...target,
      state: "idea" as const,
      note: "Saved for the first edit.",
    };
    const savedByCoreForB = {
      ...target,
      state: "discarded" as const,
      note: "Saved for the second edit.",
    };

    act(() => {
      result.current.update.mutate({ id: target.id, changes: { state: "idea" } });
      result.current.update.mutate({ id: target.id, changes: { state: "discarded" } });
    });
    await waitFor(() => {
      expect(result.current.all.data?.items[1]?.state).toBe("discarded");
    });

    // The first edit is answered while the second one is still open: the item does not flicker.
    await act(async () => {
      await answerPatch(jsonResponse(savedByCoreForA), '"idea"');
    });
    await waitFor(() => {
      expect(result.current.mutating).toBe(1);
    });
    expect(result.current.all.data?.items[1]).toMatchObject({ state: "discarded", note: null });
    expect(result.current.mexico.data?.items[0]).toMatchObject({ state: "discarded", note: null });

    await act(async () => {
      await answerPatch(jsonResponse(savedByCoreForB), '"discarded"');
    });
    await waitFor(() => {
      expect(result.current.mutating).toBe(0);
    });
    expect(result.current.all.data?.items[1]).toEqual(savedByCoreForB);
    expect(result.current.mexico.data?.items[0]).toEqual(savedByCoreForB);
  });

  it("keeps what core returned when the edit that fails belongs to another instance of the hook", async () => {
    const savedByCore = { ...target, state: "discarded" as const, note: "Saved by core." };
    const { answerPatch } = stubCore();
    const queryClient = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const first = renderHook(
      () => {
        const all = useRadarItems(NO_FILTERS);
        return { data: all.data, isSuccess: all.isSuccess, mutate: useUpdateRadarItem().mutate };
      },
      { wrapper },
    );
    const second = renderHook(() => useUpdateRadarItem(), { wrapper });
    await waitFor(() => {
      expect(first.result.current.isSuccess).toBe(true);
    });

    act(() => {
      first.result.current.mutate({ id: target.id, changes: { state: "idea" } });
      second.result.current.mutate({ id: target.id, changes: { state: "discarded" } });
    });
    await waitFor(() => {
      expect(first.result.current.data?.items[1]?.state).toBe("discarded");
    });
    await act(async () => {
      await answerPatch(jsonResponse(savedByCore), '"discarded"');
    });
    await waitFor(() => {
      expect(first.result.current.data?.items[1]).toEqual(savedByCore);
    });
    await act(async () => {
      await answerPatch(jsonResponse({ error_code: "internal_error" }, 500), '"idea"');
    });
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0);
    });

    expect(first.result.current.data?.items[1]).toEqual(savedByCore);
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

describe("useCaptureRadarItem", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const NEW: RadarQuery = { ...NO_FILTERS, state: "unreviewed" };
  const created = manualItem();
  const LISTS: Record<string, RadarQuery> = {
    unreviewed: NEW,
    "no state": NO_FILTERS,
    "same platform": { ...NEW, platform: "instagram" },
    "recent date": { ...NEW, datePreset: "24h" },
    "order by hits": { ...NEW, sort: "hits" },
    "other platform": { ...NEW, platform: "youtube" },
    market: { ...NEW, market: "mx" },
    account: { ...NEW, account: "Example Channel" },
    format: { ...NEW, format: "short" },
    "hits only": { ...NEW, hitsOnly: true },
    ideas: { ...NO_FILTERS, state: "idea" },
    discarded: { ...NO_FILTERS, state: "discarded" },
  };
  const SHOWN = ["unreviewed", "no state", "same platform", "recent date", "order by hits"];
  const NOT_SHOWN = [
    "other platform",
    "market",
    "account",
    "format",
    "hits only",
    "ideas",
    "discarded",
  ];

  // Every list of the table is mounted and loaded with the same two items and a total of 40.
  function renderLists(answer: () => Response | Promise<Response>) {
    const fetchMock = stubFetch((_url, init) =>
      init?.method === "POST"
        ? Promise.resolve(answer())
        : Promise.resolve(jsonResponse(radarPage([itemNumber(1), itemNumber(2)], NEXT_CURSOR, 40))),
    );
    const rendered = renderWithClient(() => {
      const lists = Object.fromEntries(
        Object.entries(LISTS).map(([name, query]) => [name, useRadarItems(query).data]),
      );
      return { lists, capture: useCaptureRadarItem() };
    });
    return { ...rendered, fetchMock };
  }

  const request = { url: created.url, platform: "instagram", note: "Hook idea." } as const;

  it.each(SHOWN)("puts the new item first in the list '%s' and counts it", async (name) => {
    const { result } = renderLists(() => jsonResponse(created, 201));
    await waitFor(() => {
      expect(Object.values(result.current.lists).every((data) => data !== undefined)).toBe(true);
    });

    await act(async () => {
      await result.current.capture.mutateAsync(request);
    });

    await waitFor(() => {
      const data = result.current.lists[name];
      expect(data?.items.map((item) => item.id)).toEqual([
        created.id,
        itemNumber(1).id,
        itemNumber(2).id,
      ]);
      expect(data?.total).toBe(41);
    });
  });

  it.each(NOT_SHOWN)(
    "leaves the list '%s' as it was, because it would not show the item",
    async (name) => {
      const { result } = renderLists(() => jsonResponse(created, 201));
      await waitFor(() => {
        expect(Object.values(result.current.lists).every((data) => data !== undefined)).toBe(true);
      });

      await act(async () => {
        await result.current.capture.mutateAsync(request);
      });

      // The lists that show the item have it by now, so the ones that do not had their turn.
      await waitFor(() => {
        expect(result.current.lists.unreviewed?.total).toBe(41);
      });
      const data = result.current.lists[name];
      expect(data?.items.map((item) => item.id)).toEqual([itemNumber(1).id, itemNumber(2).id]);
      expect(data?.total).toBe(40);
    },
  );

  it("does not ask for any list again, and keeps the item first", async () => {
    const { result, fetchMock } = renderLists(() => jsonResponse(created, 201));
    await waitFor(() => {
      expect(Object.values(result.current.lists).every((data) => data !== undefined)).toBe(true);
    });
    const listRequests = fetchMock.mock.calls.length;

    await act(async () => {
      await result.current.capture.mutateAsync(request);
    });

    await waitFor(() => {
      expect(result.current.lists.unreviewed?.items[0]?.id).toBe(created.id);
    });
    expect(fetchMock).toHaveBeenCalledTimes(listRequests + 1);
  });

  it("changes no list when core refuses, and reports the error", async () => {
    const { result } = renderLists(() => jsonResponse({ error_code: "validation_error" }, 422));
    await waitFor(() => {
      expect(Object.values(result.current.lists).every((data) => data !== undefined)).toBe(true);
    });

    await act(async () => {
      await result.current.capture.mutateAsync(request).catch(() => undefined);
    });

    await waitFor(() => {
      expect(result.current.capture.error).toBeInstanceOf(ApiError);
    });
    expect(result.current.lists.unreviewed?.total).toBe(40);
    expect(result.current.lists.unreviewed?.items).toHaveLength(2);
  });
});
