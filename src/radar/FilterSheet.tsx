import { ArrowRight } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { BottomSheet } from "../shell/BottomSheet";
import { SheetExitButton } from "../shell/SheetExitButton";
import type { Clock } from "./clock";
import { FilterChip } from "./FilterChip";
import {
  accountOptions,
  DATE_OPTIONS,
  FORMAT_OPTIONS,
  MARKET_OPTIONS,
  PLATFORM_OPTIONS,
} from "./filterOptions";
import { FilterSelect, type SelectOption } from "./FilterSelect";
import {
  activeFilters,
  clearFilters,
  DATE_PRESETS,
  FORMATS,
  MARKETS,
  oneOf,
  PLATFORMS,
  queryOf,
  type FilterName,
  type ListSection,
  type RadarFilters,
} from "./filters";
import { TOUCH_AREA_36 } from "./touchArea";
import { useRadarItems } from "./useRadarItems";

const FILTER_NAMES: Record<FilterName, string> = {
  market: "Mercado",
  platform: "Plataforma",
  format: "Formato",
  date: "Fecha",
  account: "Cuenta",
  hitsOnly: "Rendimiento",
};

const ACCOUNT_MENU = "max-h-64 overflow-y-auto overscroll-contain";

function activeText(active: readonly FilterName[]): string {
  if (active.length === 0) {
    return "Sin filtros activos";
  }
  const count = `${String(active.length)} ${active.length === 1 ? "filtro activo" : "filtros activos"}`;
  return `${count} · ${active.map((name) => FILTER_NAMES[name]).join(", ")}`;
}

function applyText(total: number | undefined): string {
  if (total === undefined) {
    return "Ver resultados";
  }
  return `Ver ${String(total)} ${total === 1 ? "resultado" : "resultados"}`;
}

// A group of the sheet: its name, in `signal` with a dot while the filter is on, and its controls.
function Group({ name, on, children }: { name: FilterName; on: boolean; children: ReactNode }) {
  const label = FILTER_NAMES[name];
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2.5">
      <span
        className={`flex items-center gap-1.5 font-sans text-xs font-semibold tracking-[1px] ${
          on ? "text-signal" : "text-text-subtle"
        }`}
      >
        {on && <span aria-hidden="true" className="size-1.5 rounded-full bg-signal" />}
        {label.toUpperCase()}
      </span>
      {children}
    </div>
  );
}

// The chips of one group: one is on, the first one ("Todos") leaves the filter off.
function Chips({
  options,
  value,
  onPick,
}: {
  options: readonly SelectOption[];
  value: string;
  onPick: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <FilterChip
          key={option.value}
          active={option.value === value}
          onClick={() => {
            onPick(option.value);
          }}
        >
          {option.label}
        </FilterChip>
      ))}
    </div>
  );
}

interface FilterSheetProps {
  filters: RadarFilters;
  section: ListSection;
  // The accounts of the sources, for the Cuenta filter.
  accounts: readonly string[];
  clock: Clock;
  // The filters of the draft, when the user applies them; the sheet does not close itself.
  onApply: (filters: RadarFilters) => void;
  onClose: () => void;
}

// The filters of the narrow screens (the design's Filter Sheet). The user changes a draft, and
// "Ver N resultados" applies it: N is how many items the draft leaves, asked to core as the list
// would ask it, so it is the total that the list will show.
export function FilterSheet({
  filters,
  section,
  accounts,
  clock,
  onApply,
  onClose,
}: FilterSheetProps) {
  const titleId = useId();
  const [draft, setDraft] = useState(filters);
  const total = useRadarItems(queryOf(draft, section), clock).data?.total;
  const active = activeFilters(draft);
  const on = (name: FilterName) => active.includes(name);
  return (
    <BottomSheet variant="cover" labelledBy={titleId} onClose={onClose} onScrimClick={onClose}>
      <div className="flex items-center justify-between py-1.5 pr-3 pl-5">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="font-display text-lg text-text">
            Filtros
          </h2>
          <p className="font-sans text-sm text-text-muted">{activeText(active)}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDraft(clearFilters(draft));
          }}
          className={`rounded-full px-3.5 py-2 font-sans text-base font-semibold text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-signal ${TOUCH_AREA_36}`}
        >
          Limpiar
        </button>
      </div>
      <div className="flex flex-col gap-4.5 px-5 pt-3 pb-5">
        <Group name="market" on={on("market")}>
          <Chips
            options={MARKET_OPTIONS}
            value={draft.market ?? ""}
            onPick={(value) => {
              setDraft({ ...draft, market: oneOf(MARKETS, value) });
            }}
          />
        </Group>
        <Group name="platform" on={on("platform")}>
          <Chips
            options={PLATFORM_OPTIONS}
            value={draft.platform ?? ""}
            onPick={(value) => {
              setDraft({ ...draft, platform: oneOf(PLATFORMS, value) });
            }}
          />
        </Group>
        <Group name="format" on={on("format")}>
          <Chips
            options={FORMAT_OPTIONS}
            value={draft.format ?? ""}
            onPick={(value) => {
              setDraft({ ...draft, format: oneOf(FORMATS, value) });
            }}
          />
        </Group>
        <Group name="date" on={on("date")}>
          <Chips
            options={DATE_OPTIONS}
            value={draft.datePreset}
            onPick={(value) => {
              setDraft({ ...draft, datePreset: oneOf(DATE_PRESETS, value) ?? draft.datePreset });
            }}
          />
        </Group>
        <Group name="account" on={on("account")}>
          <div className="flex">
            <FilterSelect
              name="Cuenta"
              value={draft.account ?? ""}
              options={accountOptions(accounts)}
              // Many accounts: the menu scrolls inside, so it fits in the sheet and "Ver N
              // resultados" stays in view.
              menuClassName={ACCOUNT_MENU}
              onChange={(value) => {
                setDraft({ ...draft, account: value === "" ? undefined : value });
              }}
            />
          </div>
        </Group>
        <Group name="hitsOnly" on={on("hitsOnly")}>
          <div className="flex">
            <FilterChip
              active={draft.hitsOnly}
              onClick={() => {
                setDraft({ ...draft, hitsOnly: !draft.hitsOnly });
              }}
            >
              Solo los que pegaron (≥ 3×)
            </FilterChip>
          </div>
        </Group>
      </div>
      <div className="flex flex-col px-5">
        <SheetExitButton label="Cerrar" onClick={onClose} />
      </div>
      <div className="sticky bottom-0 border-t border-border bg-surface px-5 pt-3 pb-7">
        <button
          type="button"
          onClick={() => {
            onApply(draft);
          }}
          className={`flex w-full items-center justify-center gap-1.5 rounded-full bg-action px-3.5 py-2 font-sans text-base font-semibold text-action-fg outline-none focus-visible:ring-2 focus-visible:ring-signal ${TOUCH_AREA_36}`}
        >
          {applyText(total)}
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
    </BottomSheet>
  );
}
