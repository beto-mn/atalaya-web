import { vi } from "vitest";

import type { RadarItem, RadarSource } from "../api/radar";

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
