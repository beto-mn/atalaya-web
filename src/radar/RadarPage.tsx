import { useMemo, useState } from "react";

import { ApiError } from "../api/errors";
import type { RadarSource } from "../api/radar";
import { MobileHeader } from "../shell/MobileHeader";
import { useNarrowViewport } from "../shell/useNarrowViewport";
import { CaptureModal } from "./capture/CaptureModal";
import { systemClock, type Clock } from "./clock";
import { accountsOf, sourcesCount, summarizeSources } from "./sourceStatus";
import { ItemsView } from "./ItemsView";
import {
  clearFilters,
  defaultSortOf,
  hasActiveFilters,
  queryOf,
  withSection,
  type ListSection,
  type RadarFilters,
} from "./filters";
import { SectionBar } from "./SectionBar";
import { SourceStrip } from "./SourceStrip";
import { SourcesView } from "./SourcesView";
import { Toast, type ToastData } from "./Toast";
import { useRadarCounts, type Count, type RadarCounts } from "./useRadarCounts";
import { useRadarFilters } from "./useRadarFilters";
import { useRadarItems } from "./useRadarItems";
import { useRadarSources } from "./useRadarSources";
import { useRevealItem } from "./useRevealItem";

const CAPTURED_TOAST: ToastData = {
  tone: "success",
  message: "Link capturado · aparece en Nuevos",
};
const NOT_FOUND_TOAST: ToastData = { tone: "error", message: "No se encontró el elemento" };
const REVEAL_FAILED_TOAST: ToastData = { tone: "error", message: "No se pudo abrir el elemento." };

const TITLE = "Radar de contenido";
const EYEBROW = "RADAR DE CONTENIDO";
// Below 768 px the eyebrow is shorter: the title right under it already names the page.
const MOBILE_EYEBROW = "RADAR";
const SECTION_NOUNS: Record<ListSection, string> = {
  new: "NUEVOS",
  ideas: "IDEAS",
  discarded: "DESCARTADOS",
  all: "ELEMENTOS",
};

// `unfilteredTotal` is the total of the section with no filters, asked only when the filters left
// the list empty; until it is known the eyebrow says "0" alone.
function eyebrowText(
  filters: RadarFilters,
  counts: RadarCounts,
  unfilteredTotal: number | undefined,
): string {
  if (filters.section === "sources") {
    return `${EYEBROW} · FUENTES`;
  }
  const count = counts[filters.section];
  if (typeof count === "number") {
    const noun = SECTION_NOUNS[filters.section];
    return unfilteredTotal === undefined
      ? `${EYEBROW} · ${String(count)} ${noun}`
      : `${EYEBROW} · ${String(count)} DE ${String(unfilteredTotal)} ${noun}`;
  }
  // A failed count has no number to show, and "CARGANDO" would not be true.
  return count === "pending" ? `${EYEBROW} · CARGANDO` : EYEBROW;
}

function sourcesCountOf({
  data,
  isError,
}: {
  data?: readonly RadarSource[];
  isError: boolean;
}): Count {
  if (data !== undefined) {
    return summarizeSources(data).total;
  }
  return isError ? "failed" : "pending";
}

interface MobileEyebrowState {
  filters: RadarFilters;
  counts: RadarCounts;
  unfilteredTotal: number | undefined;
  // The number of sources, or why it is not known.
  sources: Count;
}

// The eyebrow below 768 px: "RADAR · 138 NUEVOS", "RADAR · 22 FUENTES", "RADAR · 0 DE 142" when the
// filters leave nothing of a section that has items, "RADAR · 0 ELEMENTOS" when nothing was
// captured and no filter is on, "RADAR · CARGANDO" and, when a count failed, "RADAR".
function mobileEyebrowText({ filters, counts, unfilteredTotal, sources }: MobileEyebrowState) {
  const count = filters.section === "sources" ? sources : counts[filters.section];
  if (typeof count !== "number") {
    return count === "pending" ? `${MOBILE_EYEBROW} · CARGANDO` : MOBILE_EYEBROW;
  }
  if (filters.section === "sources") {
    return `${MOBILE_EYEBROW} · ${sourcesCount(count).toUpperCase()}`;
  }
  if (unfilteredTotal !== undefined) {
    return `${MOBILE_EYEBROW} · ${String(count)} DE ${String(unfilteredTotal)}`;
  }
  const nothingCaptured =
    !hasActiveFilters(filters) && Object.values(counts).every((total) => total === 0);
  return `${MOBILE_EYEBROW} · ${String(count)} ${nothingCaptured ? "ELEMENTOS" : SECTION_NOUNS[filters.section]}`;
}

// The first screen of Atalaya: the radar of content, with its sections, filters and list.
// The clock is the one the requests and the dates of the rows read.
export function RadarPage({ clock = systemClock }: { clock?: Clock }) {
  const [filters, setFilters] = useRadarFilters();
  const narrow = useNarrowViewport();
  const [capturing, setCapturing] = useState(false);
  // The item "Ver elemento" asks to show, until the filters change.
  const [revealId, setRevealId] = useState<string | null>(null);
  const [notice, setNotice] = useState<ToastData | null>(null);
  const counts = useRadarCounts(filters, clock);
  const sources = useRadarSources();
  const { section } = filters;
  // The list is empty under filters that are on: how many items the section has without them,
  // the total that "Limpiar filtros" would show.
  const emptyByFilters =
    section !== "sources" && counts[section] === 0 && hasActiveFilters(filters);
  const listSection = section === "sources" ? "new" : section;
  const unfiltered = useRadarItems(
    queryOf(clearFilters(filters), listSection, defaultSortOf(listSection)),
    clock,
    emptyByFilters,
  );

  // The list "Ver elemento" shows the item in: every section, no filter and any date.
  const allQuery = useMemo(() => queryOf(filters, "all"), [filters]);
  const allList = useRadarItems(allQuery, clock, revealId !== null);
  useRevealItem({
    id: revealId,
    query: allQuery,
    items: allList.data?.items,
    onFailed: (error) => {
      setNotice(
        error instanceof ApiError && error.status === 404 ? NOT_FOUND_TOAST : REVEAL_FAILED_TOAST,
      );
    },
  });

  // A change of the view lets go of the highlighted item.
  function changeFilters(next: RadarFilters) {
    setRevealId(null);
    setFilters(next);
  }

  function onCaptured() {
    setCapturing(false);
    setNotice(CAPTURED_TOAST);
  }

  // Shows the item the link is already in: the section Todos with every filter and the date off.
  function viewExisting(id: string) {
    setCapturing(false);
    setNotice(null);
    setFilters(withSection({ ...clearFilters(filters), datePreset: "all" }, "all"));
    setRevealId(id);
  }

  const unfilteredTotal = emptyByFilters ? unfiltered.data?.total : undefined;
  const eyebrow = narrow
    ? mobileEyebrowText({
        filters,
        counts,
        unfilteredTotal,
        sources: sourcesCountOf(sources),
      })
    : eyebrowText(filters, counts, unfilteredTotal);

  return (
    <div className="flex flex-col gap-6 max-md:gap-3">
      {narrow ? (
        <MobileHeader eyebrow={eyebrow} title={TITLE} />
      ) : (
        <header className="flex flex-col gap-1.5">
          <p className="font-sans text-xs font-semibold tracking-[1.4px] text-signal">{eyebrow}</p>
          <h1 className="font-display text-2xl text-text">{TITLE}</h1>
        </header>
      )}
      <SectionBar
        active={section}
        counts={counts}
        onSelect={(selected) => {
          changeFilters(withSection(filters, selected));
        }}
        onCapture={() => {
          setNotice(null);
          setCapturing(true);
        }}
      />
      {section === "sources" ? (
        <SourcesView clock={clock} />
      ) : (
        <>
          {sources.data !== undefined && (
            <SourceStrip
              sources={sources.data}
              now={clock()}
              onSeeSources={() => {
                changeFilters(withSection(filters, "sources"));
              }}
            />
          )}
          <ItemsView
            filters={filters}
            section={section}
            onFiltersChange={changeFilters}
            sources={sources.data}
            accounts={sources.data === undefined ? [] : accountsOf(sources.data)}
            clock={clock}
            highlightedId={revealId}
          />
        </>
      )}
      {notice !== null && (
        <Toast
          toast={notice}
          onClose={() => {
            setNotice(null);
          }}
        />
      )}
      {capturing && (
        <CaptureModal
          onClose={() => {
            setCapturing(false);
          }}
          onCaptured={onCaptured}
          onViewExisting={viewExisting}
        />
      )}
    </div>
  );
}
