import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, DuplicateItemError } from "./errors";
import {
  captureRadarItem,
  fetchRadarItem,
  fetchRadarItems,
  fetchRadarSources,
  MANUAL_PLATFORMS,
  updateRadarItem,
  type RadarItem,
} from "./radar";
import {
  jsonResponse,
  manualItem,
  NEXT_CURSOR,
  radarArticle,
  radarItem,
  radarPage,
  radarSource,
  stubFetch,
} from "../radar/testData";
import type { RadarRequest } from "../radar/filters";

const NO_FILTERS: RadarRequest = { hitsOnly: false, sort: "recent" };

// A value of the wrong type for each field of an item, so no field can stop being checked.
const WRONG_ITEM_FIELDS: Record<keyof RadarItem, unknown> = {
  id: 7,
  source_id: 7,
  platform: "myspace",
  market: "br",
  account: 7,
  url: 7,
  title: 7,
  excerpt: 7,
  format: "reel",
  approx_traffic: 7,
  duration_s: "612",
  language: 7,
  published_at: 7,
  captured_at: 7,
  metrics: "none",
  outlier_ratio: "4.2",
  priority_score: "10",
  priority_status: "done",
  priority_reason: 7,
  relevance: "high",
  pillar: 7,
  origin: "robot",
  note: 7,
  state: "archived",
};

const WRONG_METRICS_FIELDS = {
  views: "12400",
  likes: "530",
  comments: "41",
  read_at: 7,
};

const WRONG_SOURCE_FIELDS = {
  id: 7,
  name: 7,
  kind: "podcast",
  market: "br",
  platform: "x",
  account: 7,
  last_run_at: 7,
  last_status: "failed",
  error_code: 7,
};

function without(record: object, field: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record).filter(([name]) => name !== field));
}

async function errorCodeOf(promise: Promise<unknown>): Promise<string> {
  const error: unknown = await promise.then(
    () => null,
    (rejection: unknown) => rejection,
  );
  expect(error).toBeInstanceOf(ApiError);
  return (error as ApiError).errorCode;
}

describe("radar API client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("fetchRadarItems", () => {
    it("asks for the first page with no query when there are no filters", async () => {
      const page = radarPage([radarItem(), radarArticle()], NEXT_CURSOR, 120);
      const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(page)));

      const result = await fetchRadarItems(NO_FILTERS, null);

      expect(fetchMock).toHaveBeenCalledWith("/api/radar/items");
      expect(result).toEqual(page);
    });

    it("sends every filter, the order and the cursor as core names them", async () => {
      const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(radarPage([], null, 0))));

      await fetchRadarItems(
        {
          market: "mx",
          platform: "youtube",
          account: "Example Channel",
          format: "short",
          state: "idea",
          since: "2026-12-01T00:00:00+00:00",
          hitsOnly: true,
          sort: "hits",
        },
        NEXT_CURSOR,
      );

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/radar/items?market=mx&platform=youtube&account=Example+Channel&format=short" +
          "&state=idea&since=2026-12-01T00%3A00%3A00%2B00%3A00&hits_only=true&sort=hits" +
          `&cursor=${encodeURIComponent(NEXT_CURSOR)}`,
      );
    });

    it("leaves out hits_only when it is off and sort when it is recent", async () => {
      const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(radarPage([], null, 0))));

      await fetchRadarItems({ market: "us", hitsOnly: false, sort: "recent" }, null);

      expect(fetchMock).toHaveBeenCalledWith("/api/radar/items?market=us");
    });

    it("accepts a page with no items and the last page with no cursor", async () => {
      stubFetch(() => Promise.resolve(jsonResponse(radarPage([], null, 0))));

      await expect(fetchRadarItems(NO_FILTERS, null)).resolves.toEqual(radarPage([], null, 0));
    });

    it.each(Object.keys(WRONG_ITEM_FIELDS) as (keyof RadarItem)[])(
      "rejects the page when an item has no %s",
      async (field) => {
        const item = without(radarItem(), field);
        stubFetch(() =>
          Promise.resolve(jsonResponse({ ...radarPage([], null, 1), items: [item] })),
        );

        expect(await errorCodeOf(fetchRadarItems(NO_FILTERS, null))).toBe("unknown_error");
      },
    );

    it.each(Object.entries(WRONG_ITEM_FIELDS))(
      "rejects the page when the %s of an item has the wrong type or value",
      async (field, wrong) => {
        const item = { ...radarItem(), [field]: wrong };
        stubFetch(() => Promise.resolve(jsonResponse(radarPage([radarItem(), item], null, 2))));

        expect(await errorCodeOf(fetchRadarItems(NO_FILTERS, null))).toBe("unknown_error");
      },
    );

    it.each(Object.keys(WRONG_METRICS_FIELDS))(
      "rejects the page when the metrics have no %s",
      async (field) => {
        const item = { ...radarItem(), metrics: without(radarItem().metrics, field) };
        stubFetch(() =>
          Promise.resolve(jsonResponse({ ...radarPage([], null, 1), items: [item] })),
        );

        expect(await errorCodeOf(fetchRadarItems(NO_FILTERS, null))).toBe("unknown_error");
      },
    );

    it.each(Object.entries(WRONG_METRICS_FIELDS))(
      "rejects the page when the metric %s has the wrong type",
      async (field, wrong) => {
        const item = { ...radarItem(), metrics: { ...radarItem().metrics, [field]: wrong } };
        stubFetch(() =>
          Promise.resolve(jsonResponse({ ...radarPage([], null, 1), items: [item] })),
        );

        expect(await errorCodeOf(fetchRadarItems(NO_FILTERS, null))).toBe("unknown_error");
      },
    );

    it.each([
      ["has no items", { next_cursor: null, total: 0 }],
      ["has items that are not a list", { items: {}, next_cursor: null, total: 0 }],
      ["has no next_cursor", { items: [], total: 0 }],
      ["has a next_cursor that is not text", { items: [], next_cursor: 5, total: 0 }],
      ["has no total", { items: [], next_cursor: null }],
      ["has a total that is not a number", { items: [], next_cursor: null, total: "0" }],
      ["is a list", []],
      ["has an item that is a list", { items: [[]], next_cursor: null, total: 1 }],
      ["is null", null],
    ])("rejects a page that %s", async (_name, body) => {
      stubFetch(() => Promise.resolve(jsonResponse(body)));

      expect(await errorCodeOf(fetchRadarItems(NO_FILTERS, null))).toBe("unknown_error");
    });

    it("rejects a 200 that is not JSON", async () => {
      stubFetch(() =>
        Promise.resolve(
          new Response("<html>proxy page</html>", {
            status: 200,
            headers: { "content-type": "text/html" },
          }),
        ),
      );

      expect(await errorCodeOf(fetchRadarItems(NO_FILTERS, null))).toBe("unknown_error");
    });

    it.each([
      ["a 422 for an invalid cursor", 422, { error_code: "validation_error" }, "validation_error"],
      [
        "a 403 for a host that is not allowed",
        403,
        { error_code: "host_not_allowed" },
        "host_not_allowed",
      ],
      ["a 500", 500, { error_code: "internal_error" }, "internal_error"],
      ["an error code that is not snake_case", 500, { error_code: "Bad Code" }, "unknown_error"],
      ["a body without error_code", 500, { detail: "boom" }, "unknown_error"],
    ])("reports the error code of %s", async (_name, status, body, errorCode) => {
      stubFetch(() => Promise.resolve(jsonResponse(body, status)));

      expect(await errorCodeOf(fetchRadarItems(NO_FILTERS, "bad"))).toBe(errorCode);
    });

    it("reports an unknown error when the error body is not core's", async () => {
      stubFetch(() =>
        Promise.resolve(
          new Response("<html>502 Bad Gateway</html>", {
            status: 502,
            headers: { "content-type": "text/html" },
          }),
        ),
      );

      expect(await errorCodeOf(fetchRadarItems(NO_FILTERS, null))).toBe("unknown_error");
    });

    it("lets a network failure through", async () => {
      stubFetch(() => Promise.reject(new TypeError("Failed to fetch")));

      await expect(fetchRadarItems(NO_FILTERS, null)).rejects.toBeInstanceOf(TypeError);
    });
  });

  describe("captureRadarItem", () => {
    const CAPTURE = {
      url: "https://www.example.com/p/abc123",
      platform: "instagram",
      note: "Hook idea.",
    } as const;

    async function failureOf(promise: Promise<unknown>): Promise<unknown> {
      return promise.then(
        () => null,
        (rejection: unknown) => rejection,
      );
    }

    it("lists the five platforms that have no API", () => {
      expect(MANUAL_PLATFORMS).toEqual(["instagram", "tiktok", "linkedin", "x", "creative_center"]);
    });

    it("sends the capture as JSON in a POST and returns the item core answers with", async () => {
      const created = manualItem({ note: "Hook idea." });
      const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(created, 201)));

      const result = await captureRadarItem(CAPTURE);

      expect(fetchMock).toHaveBeenCalledWith("/api/radar/items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(CAPTURE),
      });
      expect(result).toEqual(created);
    });

    it("reports a 409 with the id of the item that has the link as a duplicate", async () => {
      stubFetch(() =>
        Promise.resolve(
          jsonResponse({ error_code: "duplicate", existing_id: radarItem().id }, 409),
        ),
      );

      const error = await failureOf(captureRadarItem(CAPTURE));

      expect(error).toBeInstanceOf(DuplicateItemError);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as DuplicateItemError).existingId).toBe(radarItem().id);
      expect((error as DuplicateItemError).status).toBe(409);
    });

    it.each([
      ["has no existing_id", { error_code: "duplicate" }],
      ["has an existing_id that is not text", { error_code: "duplicate", existing_id: 7 }],
      ["has another error code", { error_code: "conflict", existing_id: radarItem().id }],
      ["is not an object", "duplicate"],
    ])("fails closed when a 409 %s: it is an error, not a duplicate", async (_case, body) => {
      stubFetch(() => Promise.resolve(jsonResponse(body, 409)));

      const error = await failureOf(captureRadarItem(CAPTURE));

      expect(error).toBeInstanceOf(ApiError);
      expect(error).not.toBeInstanceOf(DuplicateItemError);
      expect((error as ApiError).status).toBe(409);
    });

    it("reports a 422 as an error with its code and status", async () => {
      stubFetch(() => Promise.resolve(jsonResponse({ error_code: "validation_error" }, 422)));

      const error = await failureOf(captureRadarItem(CAPTURE));

      expect(error).toBeInstanceOf(ApiError);
      expect(error).not.toBeInstanceOf(DuplicateItemError);
      expect((error as ApiError).errorCode).toBe("validation_error");
      expect((error as ApiError).status).toBe(422);
    });

    it("lets a failed request through: no answer is not an ApiError", async () => {
      stubFetch(() => Promise.reject(new TypeError("Failed to fetch")));

      const error = await failureOf(captureRadarItem(CAPTURE));

      expect(error).toBeInstanceOf(TypeError);
      expect(error).not.toBeInstanceOf(ApiError);
    });

    it("rejects a 201 that is not an item", async () => {
      stubFetch(() => Promise.resolve(jsonResponse(without(manualItem(), "state"), 201)));

      expect(await errorCodeOf(captureRadarItem(CAPTURE))).toBe("unknown_error");
    });
  });

  describe("fetchRadarItem", () => {
    it("asks for one item by its id and returns it", async () => {
      const item = radarItem();
      const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(item)));

      const result = await fetchRadarItem(item.id);

      expect(fetchMock).toHaveBeenCalledWith(`/api/radar/items/${item.id}`);
      expect(result).toEqual(item);
    });

    it("reports a 404 with its status, so the caller can tell the item is gone", async () => {
      stubFetch(() => Promise.resolve(jsonResponse({ error_code: "not_found" }, 404)));

      const error = await fetchRadarItem(radarItem().id).then(
        () => null,
        (rejection: unknown) => rejection,
      );

      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).errorCode).toBe("not_found");
      expect((error as ApiError).status).toBe(404);
    });

    it("rejects an answer that is not an item", async () => {
      stubFetch(() => Promise.resolve(jsonResponse(without(radarItem(), "state"))));

      expect(await errorCodeOf(fetchRadarItem(radarItem().id))).toBe("unknown_error");
    });
  });

  describe("updateRadarItem", () => {
    it("sends the changes as JSON in a PATCH and returns the item core answers with", async () => {
      const updated = radarItem({ state: "idea", note: "Use as a hook." });
      const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(updated)));

      const result = await updateRadarItem(radarItem().id, {
        state: "idea",
        note: "Use as a hook.",
      });

      expect(fetchMock).toHaveBeenCalledWith(`/api/radar/items/${radarItem().id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ state: "idea", note: "Use as a hook." }),
      });
      expect(result).toEqual(updated);
    });

    it("sends only what changes, and null to erase the note", async () => {
      const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(radarItem())));

      await updateRadarItem(radarItem().id, { note: null });

      expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{"note":null}');
    });

    it("rejects an answer that is not an item", async () => {
      stubFetch(() => Promise.resolve(jsonResponse(without(radarItem(), "state"))));

      expect(await errorCodeOf(updateRadarItem(radarItem().id, { state: "idea" }))).toBe(
        "unknown_error",
      );
    });

    it.each([
      ["not_found", 404],
      ["validation_error", 422],
      ["origin_not_allowed", 403],
      ["internal_error", 500],
    ])("reports %s", async (errorCode, status) => {
      stubFetch(() => Promise.resolve(jsonResponse({ error_code: errorCode }, status)));

      expect(await errorCodeOf(updateRadarItem(radarItem().id, { state: "idea" }))).toBe(errorCode);
    });
  });

  describe("fetchRadarSources", () => {
    it("returns the sources", async () => {
      const sources = [
        radarSource(),
        radarSource({
          id: "manual",
          name: "Manual capture",
          kind: "manual",
          market: null,
          platform: null,
          account: null,
          last_run_at: null,
          last_status: "never",
        }),
        radarSource({
          id: "feed_broken",
          name: "Example Feed",
          kind: "rss",
          market: "mx",
          platform: "web",
          account: null,
          last_status: "error",
          error_code: "fetch_error",
        }),
      ];
      const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(sources)));

      await expect(fetchRadarSources()).resolves.toEqual(sources);
      expect(fetchMock).toHaveBeenCalledWith("/api/radar/sources");
    });

    it.each(["sources_missing", "sources_invalid"])(
      "reports %s when core cannot read its sources file",
      async (errorCode) => {
        stubFetch(() => Promise.resolve(jsonResponse({ error_code: errorCode }, 503)));

        expect(await errorCodeOf(fetchRadarSources())).toBe(errorCode);
      },
    );

    it.each(Object.keys(WRONG_SOURCE_FIELDS))("rejects a source with no %s", async (field) => {
      stubFetch(() =>
        Promise.resolve(jsonResponse([radarSource(), without(radarSource(), field)])),
      );

      expect(await errorCodeOf(fetchRadarSources())).toBe("unknown_error");
    });

    it.each(Object.entries(WRONG_SOURCE_FIELDS))(
      "rejects a source whose %s has the wrong type or value",
      async (field, wrong) => {
        stubFetch(() => Promise.resolve(jsonResponse([{ ...radarSource(), [field]: wrong }])));

        expect(await errorCodeOf(fetchRadarSources())).toBe("unknown_error");
      },
    );

    it("rejects an answer that is not a list", async () => {
      stubFetch(() => Promise.resolve(jsonResponse({ sources: [] })));

      expect(await errorCodeOf(fetchRadarSources())).toBe("unknown_error");
    });
  });
});
