import { FilterSelect, type SelectOption } from "./FilterSelect";
import {
  DATE_PRESETS,
  FORMATS,
  MARKETS,
  oneOf,
  PLATFORMS,
  sortsOf,
  type DatePreset,
  type ItemFormat,
  type Platform,
  type RadarFilters,
} from "./filters";
import { formatName, marketName, platformName } from "./format";

const SORT_NAMES = { priority: "Puntaje", recent: "Recientes", hits: "Más pegaron" } as const;
const DATE_NAMES: Record<DatePreset, string> = {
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

const MARKET_OPTIONS = withAll("Todos", MARKETS, marketName);
const PLATFORM_OPTIONS = withAll("Todas", PLATFORMS, platformOption);
const FORMAT_OPTIONS = withAll("Todos", FORMATS, formatOption);
const DATE_OPTIONS = DATE_PRESETS.map((preset) => ({ value: preset, label: DATE_NAMES[preset] }));

interface FilterBarProps {
  filters: RadarFilters;
  onChange: (filters: RadarFilters) => void;
  // How many items meet the filters, or `undefined` while it is not known.
  total: number | undefined;
  // The accounts of the sources, for the Cuenta filter.
  accounts: readonly string[];
}

function itemsText(total: number | undefined): string {
  if (total === undefined) {
    return "Cargando…";
  }
  return `${String(total)} ${total === 1 ? "elemento" : "elementos"}`;
}

export function FilterBar({ filters, onChange, total, accounts }: FilterBarProps) {
  const sorts = sortsOf(filters.section);
  const accountOptions: SelectOption[] = [
    { value: "", label: "Todas" },
    ...accounts.map((account) => ({ value: account, label: account })),
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FilterSelect
        name="Mercado"
        value={filters.market ?? ""}
        options={MARKET_OPTIONS}
        onChange={(value) => {
          onChange({ ...filters, market: oneOf(MARKETS, value) });
        }}
      />
      <FilterSelect
        name="Plataforma"
        value={filters.platform ?? ""}
        options={PLATFORM_OPTIONS}
        onChange={(value) => {
          onChange({ ...filters, platform: oneOf(PLATFORMS, value) });
        }}
      />
      <FilterSelect
        name="Cuenta"
        value={filters.account ?? ""}
        options={accountOptions}
        onChange={(value) => {
          onChange({ ...filters, account: value === "" ? undefined : value });
        }}
      />
      <FilterSelect
        name="Formato"
        value={filters.format ?? ""}
        options={FORMAT_OPTIONS}
        onChange={(value) => {
          onChange({ ...filters, format: oneOf(FORMATS, value) });
        }}
      />
      <FilterSelect
        name="Fecha"
        value={filters.datePreset}
        options={DATE_OPTIONS}
        onChange={(value) => {
          onChange({ ...filters, datePreset: oneOf(DATE_PRESETS, value) ?? filters.datePreset });
        }}
      />
      <button
        type="button"
        aria-pressed={filters.hitsOnly}
        onClick={() => {
          onChange({ ...filters, hitsOnly: !filters.hitsOnly });
        }}
        className={`flex h-7 items-center rounded-full px-3 font-sans text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-signal ${
          filters.hitsOnly
            ? "fade-outline text-text shadow-ambient-signal [--fade-outline-color:var(--signal)]"
            : "border border-border bg-surface-hover text-text-muted"
        }`}
      >
        Solo los que pegaron (≥ 3×)
      </button>
      <span className="flex-1" />
      <span className="font-sans text-sm text-text-muted">{itemsText(total)}</span>
      <FilterSelect
        name="Orden"
        value={filters.sort}
        options={sorts.map((sort) => ({ value: sort, label: SORT_NAMES[sort] }))}
        onChange={(value) => {
          onChange({ ...filters, sort: oneOf(sorts, value) ?? filters.sort });
        }}
      />
    </div>
  );
}
