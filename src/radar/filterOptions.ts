import type { SelectOption } from "./SelectMenu";
import {
  DATE_PRESETS,
  FORMATS,
  MARKETS,
  PLATFORMS,
  type DatePreset,
  type ItemFormat,
  type Platform,
  type RadarSort,
} from "./filters";
import { formatName, marketName, platformName } from "./format";

// The options of the filters of the view, as the menus of the filter bar and the chips of the
// filter sheet list them.

export const SORT_NAMES: Record<RadarSort, string> = {
  priority: "Puntaje",
  recent: "Recientes",
  hits: "Más pegaron",
};
export const DATE_NAMES: Record<DatePreset, string> = {
  "24h": "24 h",
  "7d": "7 días",
  "30d": "30 días",
  all: "Todo",
};

// The filter menus name Google Trends "Tendencias" and the posts "Post", as the design does;
// the rows keep the full names of `format.ts`.
function platformOption(platform: Platform): string {
  return platform === "google_trends" ? "Tendencias" : platformName(platform);
}

function formatOption(format: ItemFormat): string {
  return format === "post" ? "Post" : formatName(format);
}

// The first option leaves the filter off: its value is the empty text.
function withAll<Value extends string>(
  allLabel: string,
  values: readonly Value[],
  nameOf: (value: Value) => string,
): SelectOption[] {
  return [
    { value: "", label: allLabel },
    ...values.map((value) => ({ value, label: nameOf(value) })),
  ];
}

export const MARKET_OPTIONS = withAll("Todos", MARKETS, marketName);
export const PLATFORM_OPTIONS = withAll("Todas", PLATFORMS, platformOption);
export const FORMAT_OPTIONS = withAll("Todos", FORMATS, formatOption);
export const DATE_OPTIONS: SelectOption[] = DATE_PRESETS.map((preset) => ({
  value: preset,
  label: DATE_NAMES[preset],
}));

export function accountOptions(accounts: readonly string[]): SelectOption[] {
  return [
    { value: "", label: "Todas" },
    ...accounts.map((account) => ({ value: account, label: account })),
  ];
}
