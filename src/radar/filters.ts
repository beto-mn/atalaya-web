import { closedList } from "../api/closedList";
import type { components } from "../api/schema";

type Schemas = components["schemas"];

export type Market = Schemas["Market"];
export type Platform = Schemas["Platform"];
export type ItemFormat = Schemas["ItemFormat"];
export type ItemState = Schemas["ItemState"];

export const MARKETS = closedList<Market>()(["us", "cn", "mx"]);
export const PLATFORMS = closedList<Platform>()([
  "youtube",
  "web",
  "google_trends",
  "instagram",
  "tiktok",
  "linkedin",
  "x",
  "creative_center",
]);
export const FORMATS = closedList<ItemFormat>()([
  "long_video",
  "short",
  "article",
  "podcast",
  "post",
  "carousel",
  "trend",
]);
export const STATES = closedList<ItemState>()(["unreviewed", "idea", "discarded"]);

// The orders the radar view offers: a subset of core's `Sort`, on purpose. Core also has
// `priority`; adding it to the view is one more value here.
export const SORTS = ["recent", "hits"] as const satisfies readonly Schemas["Sort"][];
export type RadarSort = (typeof SORTS)[number];

// What core does when `sort` is left out, so it is neither sent nor written in the URL.
export const DEFAULT_SORT = "recent" satisfies RadarSort;

export interface RadarFilters {
  market?: Market;
  platform?: Platform;
  account?: string;
  format?: ItemFormat;
  state?: ItemState;
  // ISO 8601 date with a timezone, the same text `GET /api/radar/items` takes as `since`.
  since?: string;
  hitsOnly: boolean;
  sort: RadarSort;
}

// The names are the ones of the query string of `GET /api/radar/items`.
const FILTER_PARAMS = [
  "market",
  "platform",
  "account",
  "format",
  "state",
  "since",
  "hits_only",
  "sort",
] as const;

const TRUE = "true";

// A date, a time and an offset (`Z` or `+hh:mm`). A date without a zone is ambiguous and core
// rejects it.
const ISO_DATE_WITH_ZONE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

function pick<Value extends string>(
  params: URLSearchParams,
  name: (typeof FILTER_PARAMS)[number],
  list: readonly Value[],
): Value | undefined {
  const value = params.get(name);
  return list.find((candidate) => candidate === value);
}

function parseSince(value: string | null): string | undefined {
  if (value === null || !ISO_DATE_WITH_ZONE.test(value) || Number.isNaN(Date.parse(value))) {
    return undefined;
  }
  return value;
}

// A value that is missing, empty or not valid is ignored, so a hand-edited or stale URL gives
// the defaults instead of a request that core would reject.
export function parseFilters(params: URLSearchParams): RadarFilters {
  const account = params.get("account");
  return {
    market: pick(params, "market", MARKETS),
    platform: pick(params, "platform", PLATFORMS),
    account: account === null || account === "" ? undefined : account,
    format: pick(params, "format", FORMATS),
    state: pick(params, "state", STATES),
    since: parseSince(params.get("since")),
    hitsOnly: params.get("hits_only") === TRUE,
    sort: pick(params, "sort", SORTS) ?? DEFAULT_SORT,
  };
}

// Writes the filters over `base`, which keeps every parameter that is not a filter. A filter
// that has its default value is left out.
export function serializeFilters(
  filters: RadarFilters,
  base: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  const params = new URLSearchParams(base);
  const values: Record<(typeof FILTER_PARAMS)[number], string | undefined> = {
    market: filters.market,
    platform: filters.platform,
    account: filters.account,
    format: filters.format,
    state: filters.state,
    since: filters.since,
    hits_only: filters.hitsOnly ? TRUE : undefined,
    sort: filters.sort === DEFAULT_SORT ? undefined : filters.sort,
  };
  for (const name of FILTER_PARAMS) {
    params.delete(name);
    const value = values[name];
    if (value !== undefined && value !== "") {
      params.set(name, value);
    }
  }
  return params;
}
