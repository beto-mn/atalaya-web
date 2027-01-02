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

// The orders of core's `Sort`, in the order the "Orden" menu lists them.
export const SORTS = ["priority", "recent", "hits"] as const satisfies readonly Schemas["Sort"][];
export type RadarSort = (typeof SORTS)[number];

// What core does when `sort` is left out of a request, so it is not sent.
export const CORE_DEFAULT_SORT = "recent" satisfies RadarSort;

// The sections of the glass bar. `new`, `ideas`, `discarded` and `all` list items; `sources`
// shows the capture status of the sources and does not ask for items.
export const SECTIONS = ["new", "ideas", "discarded", "all", "sources"] as const;
export type Section = (typeof SECTIONS)[number];
export type ListSection = Exclude<Section, "sources">;

// Only Nuevos has a priority to order by, and it opens in that order; every other section opens
// in the recent one. The URL writes `sort` only when it is not the default of the section.
export function defaultSortOf(section: Section): RadarSort {
  return section === "new" ? "priority" : "recent";
}

// The orders a section offers. A URL that asks for another one gets the default of the section.
export function sortsOf(section: Section): readonly RadarSort[] {
  return section === "new" ? SORTS : SORTS.filter((sort) => sort !== "priority");
}

// The state each list section asks core for; `all` asks for no state.
export const SECTION_STATES: Record<ListSection, ItemState | undefined> = {
  new: "unreviewed",
  ideas: "idea",
  discarded: "discarded",
  all: undefined,
};

// How far back the date filter looks. `all` sends no `since`.
export const DATE_PRESETS = ["24h", "7d", "30d", "all"] as const;
export type DatePreset = (typeof DATE_PRESETS)[number];
export const DEFAULT_DATE_PRESET = "7d" satisfies DatePreset;

const HOUR_MS = 60 * 60 * 1000;
const DATE_SPANS_MS: Record<Exclude<DatePreset, "all">, number> = {
  "24h": 24 * HOUR_MS,
  "7d": 7 * 24 * HOUR_MS,
  "30d": 30 * 24 * HOUR_MS,
};

// The view's filters, as the URL holds them. The date is a preset, not a date: a shared URL
// keeps meaning "the last 7 days" whenever it is opened.
export interface RadarFilters {
  section: Section;
  market?: Market;
  platform?: Platform;
  account?: string;
  format?: ItemFormat;
  datePreset: DatePreset;
  hitsOnly: boolean;
  sort: RadarSort;
}

// One list of items: the filters of the view and the state its section asks for. It is the key
// of the list in the cache, so it has no clock in it.
export type RadarQuery = Omit<RadarFilters, "section"> & { state?: ItemState };

// What `GET /api/radar/items` takes, with the names of its query string.
export interface RadarRequest {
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

const TRUE = "true";

// The names of the URL of the view. Spanish for the ones the user can read; the filters keep
// the names of core's query string.
const URL_PARAMS = [
  "seccion",
  "market",
  "platform",
  "account",
  "format",
  "fecha",
  "hits_only",
  "sort",
] as const;

// A section or a date preset as the URL writes it. A value left out is the default.
const SECTION_URL_VALUES: Record<Section, string | undefined> = {
  new: undefined,
  ideas: "ideas",
  discarded: "descartados",
  all: "todos",
  sources: "fuentes",
};
const DATE_URL_VALUES: Record<DatePreset, string | undefined> = {
  "24h": "24h",
  "7d": undefined,
  "30d": "30d",
  all: "todo",
};

// The value of the list that `value` is, or `undefined` when it is none of them.
export function oneOf<Value extends string>(
  list: readonly Value[],
  value: string | null,
): Value | undefined {
  return list.find((candidate) => candidate === value);
}

function pick<Value extends string>(
  params: URLSearchParams,
  name: (typeof URL_PARAMS)[number],
  list: readonly Value[],
): Value | undefined {
  return oneOf(list, params.get(name));
}

function fromUrlValue<Value extends string>(
  params: URLSearchParams,
  name: (typeof URL_PARAMS)[number],
  urlValues: Record<Value, string | undefined>,
  fallback: Value,
): Value {
  const value = params.get(name);
  const found = (Object.keys(urlValues) as Value[]).find(
    (candidate) => urlValues[candidate] !== undefined && urlValues[candidate] === value,
  );
  return found ?? fallback;
}

// Whether the URL carries any parameter of the view, whatever its value: the app opens the radar
// for such a URL and Inicio for one without them.
export function hasRadarParams(params: URLSearchParams): boolean {
  return URL_PARAMS.some((name) => params.has(name));
}

// A value that is missing, empty or not valid is ignored, so a hand-edited or stale URL gives
// the defaults instead of a request that core would reject.
export function parseFilters(params: URLSearchParams): RadarFilters {
  const account = params.get("account");
  const section = fromUrlValue(params, "seccion", SECTION_URL_VALUES, "new");
  return {
    section,
    market: pick(params, "market", MARKETS),
    platform: pick(params, "platform", PLATFORMS),
    account: account === null || account === "" ? undefined : account,
    format: pick(params, "format", FORMATS),
    datePreset: fromUrlValue(params, "fecha", DATE_URL_VALUES, DEFAULT_DATE_PRESET),
    hitsOnly: params.get("hits_only") === TRUE,
    sort: pick(params, "sort", sortsOf(section)) ?? defaultSortOf(section),
  };
}

// Writes the filters over `base`, which keeps every parameter that is not a filter. A filter
// that has its default value is left out.
export function serializeFilters(
  filters: RadarFilters,
  base: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  const params = new URLSearchParams(base);
  const values: Record<(typeof URL_PARAMS)[number], string | undefined> = {
    seccion: SECTION_URL_VALUES[filters.section],
    market: filters.market,
    platform: filters.platform,
    account: filters.account,
    format: filters.format,
    fecha: DATE_URL_VALUES[filters.datePreset],
    hits_only: filters.hitsOnly ? TRUE : undefined,
    sort: filters.sort === defaultSortOf(filters.section) ? undefined : filters.sort,
  };
  for (const name of URL_PARAMS) {
    params.delete(name);
    const value = values[name];
    if (value !== undefined && value !== "") {
      params.set(name, value);
    }
  }
  return params;
}

// Moves the view to a section. An order that the user picked (one that is not the default of the
// section it leaves) stays when the new section offers it; any other order falls to the default
// of the new section, so Nuevos always opens by priority unless the user chose otherwise.
export function withSection(filters: RadarFilters, section: Section): RadarFilters {
  const picked = filters.sort !== defaultSortOf(filters.section);
  const keep = picked && sortsOf(section).includes(filters.sort);
  return { ...filters, section, sort: keep ? filters.sort : defaultSortOf(section) };
}

// "Limpiar filtros": every filter and the date go back to their defaults. The section and the
// order are not filters, so they stay.
export function clearFilters({ section, sort }: RadarFilters): RadarFilters {
  return { section, datePreset: DEFAULT_DATE_PRESET, hitsOnly: false, sort };
}

// The filters that are on, in the order of the filter sheet. The default date is not one: the
// view opens with it.
export type FilterName = "market" | "platform" | "format" | "date" | "account" | "hitsOnly";

export function activeFilters(filters: RadarFilters): FilterName[] {
  const on: Record<FilterName, boolean> = {
    market: filters.market !== undefined,
    platform: filters.platform !== undefined,
    format: filters.format !== undefined,
    date: filters.datePreset !== DEFAULT_DATE_PRESET,
    account: filters.account !== undefined,
    hitsOnly: filters.hitsOnly,
  };
  return (Object.keys(on) as FilterName[]).filter((name) => on[name]);
}

// Whether any filter is on.
export function hasActiveFilters(filters: RadarFilters): boolean {
  return activeFilters(filters).length > 0;
}

// The list of a section under the filters of the view. `sort` can be left to the caller: the
// total of a list does not depend on it.
export function queryOf(
  filters: RadarFilters,
  section: ListSection,
  sort: RadarSort = filters.sort,
): RadarQuery {
  return {
    market: filters.market,
    platform: filters.platform,
    account: filters.account,
    format: filters.format,
    state: SECTION_STATES[section],
    datePreset: filters.datePreset,
    hitsOnly: filters.hitsOnly,
    sort,
  };
}

// `since` is the instant the clock gives minus the span of the preset, so it is computed when
// the request is made. UTC with a `Z`, which core takes.
export function sinceOf(preset: DatePreset, now: Date): string | undefined {
  return preset === "all"
    ? undefined
    : new Date(now.getTime() - DATE_SPANS_MS[preset]).toISOString();
}

export function requestOf(query: RadarQuery, now: Date): RadarRequest {
  return {
    market: query.market,
    platform: query.platform,
    account: query.account,
    format: query.format,
    state: query.state,
    since: sinceOf(query.datePreset, now),
    hitsOnly: query.hitsOnly,
    sort: query.sort,
  };
}

// The names are the ones of the query string of `GET /api/radar/items`.
const REQUEST_PARAMS = [
  "market",
  "platform",
  "account",
  "format",
  "state",
  "since",
  "hits_only",
  "sort",
] as const;

// A parameter that has its default (no `hits_only`, the recent order) is left out.
export function serializeRequest(request: RadarRequest): URLSearchParams {
  const params = new URLSearchParams();
  const values: Record<(typeof REQUEST_PARAMS)[number], string | undefined> = {
    market: request.market,
    platform: request.platform,
    account: request.account,
    format: request.format,
    state: request.state,
    since: request.since,
    hits_only: request.hitsOnly ? TRUE : undefined,
    sort: request.sort === CORE_DEFAULT_SORT ? undefined : request.sort,
  };
  for (const name of REQUEST_PARAMS) {
    const value = values[name];
    if (value !== undefined && value !== "") {
      params.set(name, value);
    }
  }
  return params;
}
