import {
  ApiError,
  DuplicateItemError,
  readErrorCode,
  readJson,
  UNKNOWN_ERROR_CODE,
} from "./errors";
import { closedList } from "./closedList";
import type { components } from "./schema";
import {
  FORMATS,
  MARKETS,
  PLATFORMS,
  serializeRequest,
  STATES,
  type RadarRequest,
} from "../radar/filters";

type Schemas = components["schemas"];

export type RadarItem = Schemas["RadarItem"];
export type RadarItemPage = Schemas["RadarItemPage"];
export type RadarItemChanges = Schemas["RadarItemUpdate"];
export type RadarSource = Schemas["RadarSource"];
export type ManualCapture = Schemas["ManualCapture"];
export type ManualPlatform = Schemas["ManualPlatform"];
type DuplicateError = Schemas["DuplicateError"];
export type RadarSummary = Schemas["RadarSummary"];
type Metrics = Schemas["Metrics"];
type StateCounts = Schemas["StateCounts"];
type LatestIdea = Schemas["LatestIdea"];
type FailingSource = Schemas["FailingSource"];
type SourcesSummary = Schemas["SourcesSummary"];

const ORIGINS = closedList<RadarItem["origin"]>()(["auto", "manual"]);
const PRIORITY_STATUSES = closedList<RadarItem["priority_status"]>()([
  "ok",
  "no_performance_data",
  "pending_judgment",
]);
const SOURCE_KINDS = closedList<Schemas["SourceKind"]>()(["rss", "youtube", "trends", "manual"]);
const SOURCE_PLATFORMS = closedList<Schemas["SourcePlatform"]>()([
  "web",
  "youtube",
  "google_trends",
]);
// The platforms a link can be captured for by hand: the ones that have no API.
export const MANUAL_PLATFORMS = closedList<ManualPlatform>()([
  "instagram",
  "tiktok",
  "linkedin",
  "x",
  "creative_center",
]);
const LAST_STATUSES = closedList<Schemas["LastStatus"]>()(["ok", "error", "never"]);
const SUMMARY_SOURCES_STATUSES = closedList<SourcesSummary["status"]>()([
  "ok",
  "sources_missing",
  "sources_invalid",
]);

// Runtime guards of the generated types. `Shape` asks for one guard per field of the type, so
// the compiler fails when core adds, removes or changes a field and the guard is not updated.
type Guard<Value> = (value: unknown) => value is Value;
type Shape<Value> = { [Field in keyof Value]-?: Guard<Value[Field]> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function nullable<Value>(guard: Guard<Value>): Guard<Value | null> {
  return (value): value is Value | null => value === null || guard(value);
}

function oneOf<Value extends string>(list: readonly Value[]): Guard<Value> {
  return (value): value is Value => list.some((candidate) => candidate === value);
}

function arrayOf<Value>(guard: Guard<Value>): Guard<Value[]> {
  return (value): value is Value[] => Array.isArray(value) && value.every(guard);
}

function hasShape<Value>(shape: Shape<Value>): Guard<Value> {
  const fields = Object.keys(shape) as (keyof Value & string)[];
  return (value): value is Value =>
    isRecord(value) && fields.every((field) => shape[field](value[field]));
}

const isMetrics = hasShape<Metrics>({
  views: nullable(isNumber),
  likes: nullable(isNumber),
  comments: nullable(isNumber),
  read_at: nullable(isString),
});

const isRadarItem = hasShape<RadarItem>({
  id: isString,
  source_id: isString,
  platform: oneOf(PLATFORMS),
  market: nullable(oneOf(MARKETS)),
  account: nullable(isString),
  url: isString,
  title: nullable(isString),
  excerpt: nullable(isString),
  format: nullable(oneOf(FORMATS)),
  approx_traffic: nullable(isString),
  duration_s: nullable(isNumber),
  language: nullable(isString),
  published_at: nullable(isString),
  captured_at: isString,
  metrics: isMetrics,
  outlier_ratio: nullable(isNumber),
  priority_score: nullable(isNumber),
  priority_status: oneOf(PRIORITY_STATUSES),
  priority_reason: nullable(isString),
  relevance: nullable(isNumber),
  pillar: nullable(isString),
  origin: oneOf(ORIGINS),
  note: nullable(isString),
  state: oneOf(STATES),
});

const isDuplicateError = hasShape<DuplicateError>({
  error_code: oneOf(["duplicate"] as const),
  existing_id: isString,
});

const isRadarItemPage = hasShape<RadarItemPage>({
  items: arrayOf(isRadarItem),
  next_cursor: nullable(isString),
  total: isNumber,
});

const isRadarSources = arrayOf(
  hasShape<RadarSource>({
    id: isString,
    name: isString,
    kind: oneOf(SOURCE_KINDS),
    market: nullable(oneOf(MARKETS)),
    platform: nullable(oneOf(SOURCE_PLATFORMS)),
    account: nullable(isString),
    last_run_at: nullable(isString),
    last_status: oneOf(LAST_STATUSES),
    error_code: nullable(isString),
  }),
);

async function readApiError(response: Response): Promise<ApiError> {
  return new ApiError(await readErrorCode(response), response.status);
}

async function readBody<Body>(guard: Guard<Body>, response: Response): Promise<Body> {
  const body = await readJson(response);
  // Fail closed: a 2xx that is not the body core sends is reported, never shown.
  if (!guard(body)) {
    throw new ApiError(UNKNOWN_ERROR_CODE, response.status);
  }
  return body;
}

const isRadarSummary = hasShape<RadarSummary>({
  counts: hasShape<StateCounts>({ unreviewed: isNumber, idea: isNumber, discarded: isNumber }),
  unreviewed_today: isNumber,
  hits_last_7_days: isNumber,
  latest_idea: nullable(
    hasShape<LatestIdea>({ id: isString, title: nullable(isString), note: nullable(isString) }),
  ),
  top_hits: arrayOf(isRadarItem),
  sources: hasShape<SourcesSummary>({
    status: oneOf(SUMMARY_SOURCES_STATUSES),
    error_count: isNumber,
    failing: arrayOf(
      hasShape<FailingSource>({
        id: isString,
        name: isString,
        error_code: nullable(isString),
        last_run_at: nullable(isString),
      }),
    ),
  }),
});

async function request<Body>(guard: Guard<Body>, ...args: Parameters<typeof fetch>): Promise<Body> {
  const response = await fetch(...args);
  if (!response.ok) {
    throw await readApiError(response);
  }
  return readBody(guard, response);
}

// `cursor` is the `next_cursor` of the previous page, or null for the first one.
export function fetchRadarItems(
  criteria: RadarRequest,
  cursor: string | null,
): Promise<RadarItemPage> {
  const params = serializeRequest(criteria);
  if (cursor !== null) {
    params.set("cursor", cursor);
  }
  const query = params.size > 0 ? `?${params.toString()}` : "";
  return request(isRadarItemPage, `/api/radar/items${query}`);
}

export function updateRadarItem(id: string, changes: RadarItemChanges): Promise<RadarItem> {
  return request(isRadarItem, `/api/radar/items/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(changes),
  });
}

// Answers 503 with `sources_missing` or `sources_invalid` when core cannot read its sources file.
export function fetchRadarSources(): Promise<RadarSource[]> {
  return request(isRadarSources, "/api/radar/sources");
}

// Answers 409 with the id of the item that has the link (`DuplicateItemError`) and 422 when the
// URL or the platform are not valid. A 409 whose body is not core's duplicate body is an
// `ApiError`, never taken for a duplicate.
export async function captureRadarItem(capture: ManualCapture): Promise<RadarItem> {
  const response = await fetch("/api/radar/items", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(capture),
  });
  if (!response.ok) {
    if (response.status === 409) {
      const body = await readJson(response.clone());
      if (isDuplicateError(body)) {
        throw new DuplicateItemError(body.existing_id);
      }
    }
    throw await readApiError(response);
  }
  return readBody(isRadarItem, response);
}

// Answers 404 when the item does not exist.
export function fetchRadarItem(id: string): Promise<RadarItem> {
  return request(isRadarItem, `/api/radar/items/${encodeURIComponent(id)}`);
}

// The summary of the radar for Inicio, in one request. Unlike `fetchRadarSources`, it answers 200
// when the sources file cannot be read: that is `sources.status`.
export function fetchRadarSummary(): Promise<RadarSummary> {
  return request(isRadarSummary, "/api/radar/summary");
}
