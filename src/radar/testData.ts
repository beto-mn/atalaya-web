import { vi } from "vitest";

import type { RadarItem, RadarSource, RadarSummary } from "../api/radar";

// Test helpers for the radar. The bodies have the shape that `atalaya_core/api/radar.py`
// serializes: datetimes as ISO text in UTC (`Z`), every field present and `null` when it has no
// value, and the judgment fields (`priority_score`, `priority_reason`, `relevance`, `pillar`)
// still `null` with the status `pending_judgment`. All the data is invented.

export const NEXT_CURSOR =
  "eyJzb3J0IjoicmVjZW50IiwiZGF0ZSI6IjIwMjYtMTItMTlUMDk6MDA6MDBaIiwiaWQiOiJiMmM0ZTZhOGQwZjE0MjM1ODZhN2I4YzlkMGUxZjIwMyIsInJhdGlvIjpudWxsLCJzY29yZSI6bnVsbH0=";

export function radarItem(overrides: Partial<RadarItem> = {}): RadarItem {
  return {
    id: "3f9c1d2e5a7b4c8d9e0f1a2b3c4d5e6f",
    source_id: "channel_example",
    platform: "youtube",
    market: "us",
    account: "Example Channel",
    url: "https://www.example.com/watch?v=abc123",
    title: "An example video",
    excerpt: "A short example description.",
    format: "long_video",
    approx_traffic: null,
    duration_s: 612,
    language: "en",
    published_at: "2026-12-20T14:30:00Z",
    captured_at: "2026-12-21T06:00:00Z",
    metrics: { views: 12400, likes: 530, comments: 41, read_at: "2026-12-21T06:00:00Z" },
    outlier_ratio: 4.2,
    priority_score: null,
    priority_status: "pending_judgment",
    priority_reason: null,
    relevance: null,
    pillar: null,
    origin: "auto",
    note: null,
    state: "unreviewed",
    ...overrides,
  };
}

// An item from a feed: no metrics and no ratio, and `published_at` may be missing.
export function radarArticle(overrides: Partial<RadarItem> = {}): RadarItem {
  return radarItem({
    id: "b2c4e6a8d0f1423586a7b8c9d0e1f203",
    source_id: "feed_example",
    platform: "web",
    market: "mx",
    account: null,
    url: "https://news.example.com/articles/example",
    title: "An example article",
    excerpt: null,
    format: "article",
    duration_s: null,
    language: "es",
    published_at: null,
    metrics: { views: null, likes: null, comments: null, read_at: null },
    outlier_ratio: null,
    ...overrides,
  });
}

// What `POST /api/radar/items` answers with: the item of a manual capture. It has only its link,
// its platform and its note; everything else is null, the origin is manual and its judgment is
// pending.
export function manualItem(overrides: Partial<RadarItem> = {}): RadarItem {
  return radarItem({
    id: "7d1e9b3a5c2f4086a1b2c3d4e5f60718",
    source_id: "manual",
    platform: "instagram",
    market: null,
    account: null,
    url: "https://www.example.com/p/abc123",
    title: null,
    excerpt: null,
    format: null,
    duration_s: null,
    language: null,
    published_at: null,
    captured_at: "2026-12-22T10:00:00Z",
    metrics: { views: null, likes: null, comments: null, read_at: null },
    outlier_ratio: null,
    origin: "manual",
    ...overrides,
  });
}

export function radarSource(overrides: Partial<RadarSource> = {}): RadarSource {
  return {
    id: "channel_example",
    name: "Example Channel",
    kind: "youtube",
    market: "us",
    platform: "youtube",
    account: "Example Channel",
    last_run_at: "2026-12-21T06:00:00Z",
    last_status: "ok",
    error_code: null,
    ...overrides,
  };
}

// The fixed source that `GET /api/radar/sources` always lists: no job captures it, so it is
// always `never`, and it has no market, platform or account.
export function manualSource(): RadarSource {
  return radarSource({
    id: "manual",
    name: "Manual capture",
    kind: "manual",
    market: null,
    platform: null,
    account: null,
    last_run_at: null,
    last_status: "never",
  });
}

// The answer of `GET /api/radar/summary` for a radar that has data: `top_hits` are items with
// `outlier_ratio` of 3.0 or more, from the highest ratio down (at most 4), and every source is fine.
export function radarSummary(overrides: Partial<RadarSummary> = {}): RadarSummary {
  return {
    counts: { unreviewed: 138, idea: 12, discarded: 92 },
    unreviewed_today: 24,
    hits_last_7_days: 7,
    latest_idea: {
      id: "5d7e9f1a3b5c4d6e8f0a1b2c3d4e5f60",
      title: "An example idea title",
      note: "An example note for the idea.",
    },
    top_hits: [
      radarItem({
        id: "a1b2c3d4e5f60718293a4b5c6d7e8f90",
        title: "The example hit",
        url: "https://www.example.com/watch?v=hit1",
        published_at: "2026-12-20T14:30:00Z",
        outlier_ratio: 6.1,
      }),
      radarItem({
        id: "b2c3d4e5f60718293a4b5c6d7e8f90a1",
        platform: "web",
        market: "mx",
        account: "Example Feed",
        title: "Another example hit",
        url: "https://news.example.com/articles/hit2",
        published_at: "2026-12-21T08:00:00Z",
        outlier_ratio: 4.4,
        state: "idea",
      }),
    ],
    sources: { status: "ok", error_count: 0, failing: [] },
    ...overrides,
  };
}

export function radarPage(items: RadarItem[], nextCursor: string | null, total: number) {
  return { items, next_cursor: nextCursor, total };
}

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

// fetch is the only mock: it is the boundary to core.
export function stubFetch(implementation: (url: string, init?: RequestInit) => Promise<Response>) {
  const fetchMock = vi.fn(implementation);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

interface CoreHandlers {
  // The body (or the response) for a `GET /api/radar/items`, from its query string.
  items?: (params: URLSearchParams) => unknown;
  sources?: () => unknown;
  summary?: () => unknown;
  // The body (or the response) for a `GET /api/health`.
  health?: () => unknown;
  // The response to a `PATCH /api/radar/items/{id}`, from the item id and the JSON it sent.
  patch?: (id: string, body: unknown) => Response | Promise<Response>;
  // The response to a `POST /api/radar/items` (a manual capture), from the JSON it sent.
  capture?: (body: unknown) => Response | Promise<Response>;
  // The response to a `GET /api/radar/items/{id}`, from the item id.
  item?: (id: string) => Response | Promise<Response>;
}

function asResponse(body: unknown): Response {
  return body instanceof Response ? body : jsonResponse(body);
}

// A fake core behind `fetch`: it answers each route of the radar API with what the test gives,
// and rejects any other request, so a call the test did not expect fails it.
export function stubCore(handlers: CoreHandlers) {
  return stubFetch((url, init) => {
    const { pathname, searchParams } = new URL(url, "http://localhost");
    const method = init?.method ?? "GET";
    if (method === "GET" && pathname === "/api/radar/items" && handlers.items) {
      return Promise.resolve(asResponse(handlers.items(searchParams)));
    }
    if (method === "GET" && pathname === "/api/radar/sources" && handlers.sources) {
      return Promise.resolve(asResponse(handlers.sources()));
    }
    if (method === "GET" && pathname === "/api/radar/summary" && handlers.summary) {
      return Promise.resolve(asResponse(handlers.summary()));
    }
    if (method === "GET" && pathname === "/api/health" && handlers.health) {
      return Promise.resolve(asResponse(handlers.health()));
    }
    if (method === "POST" && pathname === "/api/radar/items" && handlers.capture) {
      const body: unknown = JSON.parse(init?.body as string);
      return Promise.resolve(handlers.capture(body));
    }
    const id = /^\/api\/radar\/items\/([^/]+)$/.exec(pathname)?.[1];
    if (method === "GET" && id !== undefined && handlers.item) {
      return Promise.resolve(handlers.item(id));
    }
    if (method === "PATCH" && id !== undefined && handlers.patch) {
      const body: unknown = JSON.parse(init?.body as string);
      return Promise.resolve(handlers.patch(id, body));
    }
    return Promise.reject(new Error(`Unexpected request: ${method} ${url}`));
  });
}
