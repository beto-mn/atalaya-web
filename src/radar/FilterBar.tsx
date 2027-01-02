import { FilterChip } from "./FilterChip";
import {
  accountOptions,
  DATE_OPTIONS,
  FORMAT_OPTIONS,
  MARKET_OPTIONS,
  PLATFORM_OPTIONS,
  SORT_NAMES,
} from "./filterOptions";
import { FilterSelect } from "./FilterSelect";
import {
  DATE_PRESETS,
  FORMATS,
  MARKETS,
  oneOf,
  PLATFORMS,
  sortsOf,
  type RadarFilters,
} from "./filters";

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
        options={accountOptions(accounts)}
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
      <FilterChip
        active={filters.hitsOnly}
        onClick={() => {
          onChange({ ...filters, hitsOnly: !filters.hitsOnly });
        }}
      >
        Solo los que pegaron (≥ 3×)
      </FilterChip>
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
