import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";

import type { Clock } from "./clock";
import { SORT_NAMES } from "./filterOptions";
import { chipLook } from "./chipLook";
import { FilterChip } from "./FilterChip";
import { FilterSelect } from "./FilterSelect";
import { FilterSheet } from "./FilterSheet";
import {
  activeFilters,
  hasActiveFilters,
  oneOf,
  sortsOf,
  type DatePreset,
  type ListSection,
  type RadarFilters,
} from "./filters";

const SECTION_NOUNS: Record<ListSection, [one: string, many: string]> = {
  new: ["nuevo", "nuevos"],
  ideas: ["idea", "ideas"],
  discarded: ["descartado", "descartados"],
  all: ["elemento", "elementos"],
};

const DATE_SPANS: Record<DatePreset, string | null> = {
  "24h": "últimas 24 horas",
  "7d": "últimos 7 días",
  "30d": "últimos 30 días",
  all: null,
};

interface ResultCount {
  // How many items meet the filters; `undefined` while it is not known.
  total: number | undefined;
  // The list could not be loaded.
  failed: boolean;
}

// "138 nuevos · últimos 7 días". A section that has nothing counts "elementos", and a list that is
// empty with no filter on (nothing was captured) says nothing about dates.
function resultText(
  { total, failed }: ResultCount,
  filters: RadarFilters,
  section: ListSection,
): string {
  if (failed) {
    return "—";
  }
  if (total === undefined) {
    return "Cargando…";
  }
  const [one, many] = SECTION_NOUNS[total === 0 ? "all" : section];
  const count = `${String(total)} ${total === 1 ? one : many}`;
  const span = DATE_SPANS[filters.datePreset];
  return span === null || (total === 0 && !hasActiveFilters(filters))
    ? count
    : `${count} · ${span}`;
}

interface MobileFilterRowProps extends ResultCount {
  filters: RadarFilters;
  section: ListSection;
  // The accounts of the sources, for the Cuenta filter.
  accounts: readonly string[];
  clock: Clock;
  onChange: (filters: RadarFilters) => void;
}

// The filters of the narrow screens (the design's Filter Scroller and Result Count): the button
// of the filter sheet with how many filters are on, the order, the "solo los que pegaron" chip
// and under them how many items the list has. It is the filter bar of the desktop in three pieces.
export function MobileFilterRow({
  filters,
  section,
  accounts,
  clock,
  total,
  failed,
  onChange,
}: MobileFilterRowProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const sorts = sortsOf(filters.section);
  const on = activeFilters(filters).length;
  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            setSheetOpen(true);
          }}
          className={`${chipLook(on > 0)} flex-none gap-1.5 px-2.5`}
        >
          <SlidersHorizontal size={14} aria-hidden="true" className="text-nav-active-icon" />
          {on > 0 ? `Filtros · ${String(on)}` : "Filtros"}
        </button>
        <FilterSelect
          name="Orden"
          value={filters.sort}
          options={sorts.map((sort) => ({ value: sort, label: SORT_NAMES[sort] }))}
          onChange={(value) => {
            onChange({ ...filters, sort: oneOf(sorts, value) ?? filters.sort });
          }}
          className="min-w-0 flex-1 [&>button]:w-full"
        />
        <FilterChip
          active={filters.hitsOnly}
          onClick={() => {
            onChange({ ...filters, hitsOnly: !filters.hitsOnly });
          }}
          className="flex-none px-3 whitespace-nowrap"
        >
          Pegaron ≥ 3×
        </FilterChip>
      </div>
      <p className="font-sans text-xs text-text-subtle">
        {resultText({ total, failed }, filters, section)}
      </p>
      {sheetOpen && (
        <FilterSheet
          filters={filters}
          section={section}
          accounts={accounts}
          clock={clock}
          onApply={(next) => {
            setSheetOpen(false);
            onChange(next);
          }}
          onClose={() => {
            setSheetOpen(false);
          }}
        />
      )}
    </>
  );
}
