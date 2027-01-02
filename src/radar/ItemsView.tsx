import { CloudOff, Radar, SearchX } from "lucide-react";
import { useEffect, useRef } from "react";

import { useNarrowViewport } from "../shell/useNarrowViewport";
import type { Clock } from "./clock";
import { EmptyState } from "./EmptyState";
import { FilterBar } from "./FilterBar";
import { HighlightTag } from "./HighlightTag";
import {
  clearFilters,
  hasActiveFilters,
  queryOf,
  type DatePreset,
  type ListSection,
  type RadarFilters,
} from "./filters";
import { MobileFilterRow } from "./MobileFilterRow";
import { NoteEditor } from "./NoteEditor";
import { NoteSheet } from "./NoteSheet";
import type { RadarItem as RadarItemFromCore, RadarSource } from "../api/radar";
import { PriorityLine } from "./PriorityLine";
import { RadarCard } from "./RadarCard";
import { RadarItem, type RadarItemPriority } from "./RadarItem";
import { ScoreRing } from "./ScoreRing";
import { summarizeSources } from "./sourceStatus";
import { SkeletonList } from "./SkeletonList";
import { Toast } from "./Toast";
import { TOUCH_AREA_36 } from "./touchArea";
import { useRadarActions } from "./useRadarActions";
import { useRadarItems } from "./useRadarItems";

// Core's pages have a fixed size of 50, so the button says so.
const PAGE_SIZE = 50;

const DATE_PHRASES: Record<DatePreset, string> = {
  "24h": " de las últimas 24 horas",
  "7d": " de los últimos 7 días",
  "30d": " de los últimos 30 días",
  all: "",
};

// The narrow screens leave out the span of the date: the line above the list already says it.
function emptyFilterText(filters: RadarFilters, narrow: boolean): string {
  const verb = filters.hitsOnly ? "pegó (≥ 3×)" : "coincide";
  const advice =
    filters.datePreset === "all"
      ? "Quita algún filtro."
      : "Prueba otra fecha o quita algún filtro.";
  const span = narrow ? "" : DATE_PHRASES[filters.datePreset];
  return `Ningún elemento${span} ${verb} con los filtros actuales. ${advice}`;
}

interface EmptyListProps {
  filters: RadarFilters;
  sources: readonly RadarSource[] | undefined;
  onFiltersChange: (filters: RadarFilters) => void;
  onSeeSources: () => void;
  onCapture: () => void;
}

// The list has no item. With no filter on, nothing was captured when no source has ever run
// (the manual one aside); the sources that are loading or failed say nothing, so it is not that.
// The narrow screens draw an icon in each state, and in the first one the two ways forward.
function EmptyList({ filters, sources, onFiltersChange, onSeeSources, onCapture }: EmptyListProps) {
  const narrow = useNarrowViewport();
  const filtered = hasActiveFilters(filters);
  if (!filtered && sources !== undefined && summarizeSources(sources).lastRunAt === null) {
    return (
      <EmptyState
        title="Todavía no hay capturas"
        icon={Radar}
        action={narrow ? { label: "Ver fuentes", onClick: onSeeSources } : undefined}
        primaryAction={narrow ? { label: "Capturar link", onClick: onCapture } : undefined}
      >
        {narrow
          ? "Las fuentes corren una vez al día. Cuando termine la primera corrida, lo capturado aparecerá aquí."
          : "Las fuentes corren una vez al día. Cuando la primera corrida termine, lo capturado aparecerá aquí."}
      </EmptyState>
    );
  }
  if (!filtered) {
    return (
      <EmptyState title="Nada en esta sección">
        Todavía no hay elementos en esta sección.
      </EmptyState>
    );
  }
  return (
    <EmptyState
      title="Nada con estos filtros"
      icon={SearchX}
      action={{
        label: "Limpiar filtros",
        onClick: () => {
          onFiltersChange(clearFilters(filters));
        },
      }}
    >
      {emptyFilterText(filters, narrow)}
    </EmptyState>
  );
}

// Only Nuevos ranks its items, so only there does a row get the ring and the line.
function priorityOf(item: RadarItemFromCore): RadarItemPriority {
  return {
    ring: <ScoreRing status={item.priority_status} score={item.priority_score} />,
    line: (
      <PriorityLine
        status={item.priority_status}
        pillar={item.pillar}
        reason={item.priority_reason}
      />
    ),
  };
}

// The card has no separate ring: the mobile line draws it, next to the pillar.
function mobilePriorityOf(item: RadarItemFromCore) {
  return (
    <PriorityLine
      variant="mobile"
      status={item.priority_status}
      score={item.priority_score}
      pillar={item.pillar}
      reason={item.priority_reason}
    />
  );
}

interface ListFooterProps {
  shown: number;
  total: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isNextPageError: boolean;
  onLoadMore: () => void;
}

function ListFooter(props: ListFooterProps) {
  const { shown, total, hasNextPage, isFetchingNextPage, isNextPageError, onLoadMore } = props;
  return (
    <footer className="flex flex-col items-center gap-3 py-4 font-sans text-sm text-text-muted max-md:gap-2.5 max-md:pt-2 max-md:pb-0">
      {isNextPageError && (
        <p role="alert" className="text-danger">
          No se pudo cargar más.
        </p>
      )}
      {hasNextPage ? (
        <>
          <span>{`Mostrando ${String(shown)} de ${String(total)}`}</span>
          <button
            type="button"
            disabled={isFetchingNextPage}
            onClick={onLoadMore}
            className={`rounded-full border border-border bg-surface-hover px-4 py-2 font-sans text-md font-medium text-text outline-none focus-visible:ring-2 focus-visible:ring-signal disabled:opacity-60 max-md:border-border-strong max-md:px-3.5 max-md:text-base max-md:font-semibold ${TOUCH_AREA_36}`}
          >
            {isFetchingNextPage ? "Cargando…" : `Cargar ${String(PAGE_SIZE)} más`}
          </button>
        </>
      ) : (
        <span>{`Mostrando ${String(total)} de ${String(total)} · ya no hay más`}</span>
      )}
    </footer>
  );
}

interface ItemsViewProps {
  filters: RadarFilters;
  section: ListSection;
  onFiltersChange: (filters: RadarFilters) => void;
  // The sources, once they have loaded.
  sources: readonly RadarSource[] | undefined;
  // The accounts of the sources, for the Cuenta filter.
  accounts: readonly string[];
  clock: Clock;
  // The item "Ver elemento" pointed to: the list scrolls to it and draws it highlighted.
  highlightedId: string | null;
  // The two ways forward of an empty radar on the narrow screens: the sources, and the capture.
  onSeeSources: () => void;
  onCapture: () => void;
}

// The filters and the list of one section, with its states: loading, error, empty, with data
// and the end of the list.
export function ItemsView({
  filters,
  section,
  onFiltersChange,
  sources,
  accounts,
  clock,
  highlightedId,
  onSeeSources,
  onCapture,
}: ItemsViewProps) {
  const narrow = useNarrowViewport();
  const items = useRadarItems(queryOf(filters, section), clock);
  const list = items.data?.items ?? [];
  const actions = useRadarActions(list);
  const now = clock();
  const highlightedRow = useRef<HTMLLIElement>(null);
  const highlightedShown = list.some((item) => item.id === highlightedId);

  useEffect(() => {
    if (highlightedShown) {
      highlightedRow.current?.scrollIntoView({ block: "center" });
    }
  }, [highlightedId, highlightedShown]);

  // What a row or a card does to its item.
  const itemActions = {
    onSaveIdea: actions.openIdeaEditor,
    onDiscard: actions.discard,
    onUndo: actions.undo,
    onEditNote: actions.openNoteEditor,
  };

  function body() {
    if (items.data === undefined) {
      return items.isError ? (
        <EmptyState
          tone="danger"
          title="No se pudo cargar el radar"
          icon={CloudOff}
          action={{
            label: "Reintentar",
            onClick: () => {
              void items.refetch();
            },
          }}
        >
          {narrow
            ? "La API no respondió. Revisa que el servicio esté arriba y vuelve a intentar."
            : "La API no respondió. Revisa que el servicio esté arriba y vuelve a intentar; los filtros se conservan."}
        </EmptyState>
      ) : (
        <SkeletonList shape={narrow ? "card" : "row"} />
      );
    }
    if (list.length === 0) {
      return (
        <EmptyList
          filters={filters}
          sources={sources}
          onFiltersChange={onFiltersChange}
          onSeeSources={onSeeSources}
          onCapture={onCapture}
        />
      );
    }
    const { editing } = actions;
    return (
      <>
        <ul className="flex flex-col gap-2 max-md:gap-3">
          {list.map((item) => (
            <li
              key={item.id}
              ref={item.id === highlightedId ? highlightedRow : undefined}
              className="flex flex-col gap-2"
            >
              {item.id === highlightedId && <HighlightTag />}
              {narrow ? (
                <RadarCard
                  item={item}
                  now={now}
                  highlighted={item.id === highlightedId}
                  priority={section === "new" ? mobilePriorityOf(item) : undefined}
                  actions={itemActions}
                />
              ) : (
                <RadarItem
                  item={item}
                  now={now}
                  highlighted={item.id === highlightedId}
                  priority={section === "new" ? priorityOf(item) : undefined}
                  actions={itemActions}
                />
              )}
              {!narrow && editing?.id === item.id && (
                <NoteEditor
                  mode={editing.mode}
                  initialNote={editing.mode === "note" ? (item.note ?? "") : ""}
                  onSave={(note) => {
                    if (editing.mode === "idea") {
                      actions.saveIdea(item.id, note);
                    } else {
                      actions.saveNote(item.id, note);
                    }
                  }}
                  onCancel={actions.closeEditor}
                />
              )}
            </li>
          ))}
        </ul>
        <ListFooter
          shown={list.length}
          total={items.data.total}
          hasNextPage={items.hasNextPage}
          isFetchingNextPage={items.isFetchingNextPage}
          isNextPageError={items.isFetchNextPageError}
          onLoadMore={() => {
            void items.fetchNextPage();
          }}
        />
      </>
    );
  }

  // The narrow screens edit the note in a sheet, not in line under the card.
  const editedItem = list.find((item) => item.id === actions.editing?.id);
  const { editing } = actions;

  return (
    <>
      {narrow ? (
        <MobileFilterRow
          filters={filters}
          section={section}
          accounts={accounts}
          clock={clock}
          total={items.data?.total}
          failed={items.isError && items.data === undefined}
          onChange={onFiltersChange}
        />
      ) : (
        <FilterBar
          filters={filters}
          onChange={onFiltersChange}
          total={items.data?.total}
          accounts={accounts}
        />
      )}
      {body()}
      {narrow && editing !== null && editedItem !== undefined && (
        <NoteSheet
          mode={editing.mode}
          itemTitle={editedItem.title ?? editedItem.url}
          initialNote={editing.mode === "note" ? (editedItem.note ?? "") : ""}
          onSave={(note) => {
            if (editing.mode === "idea") {
              actions.saveIdea(editedItem.id, note);
            } else {
              actions.saveNote(editedItem.id, note);
            }
          }}
          onCancel={actions.closeEditor}
        />
      )}
      {actions.toast !== null && <Toast toast={actions.toast} onClose={actions.closeToast} />}
    </>
  );
}
