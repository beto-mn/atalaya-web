import { systemClock, type Clock } from "./clock";
import { accountsOf } from "./sourceStatus";
import { ItemsView } from "./ItemsView";
import {
  clearFilters,
  DEFAULT_SORT,
  hasActiveFilters,
  queryOf,
  type ListSection,
  type RadarFilters,
} from "./filters";
import { SectionBar } from "./SectionBar";
import { SourceStrip } from "./SourceStrip";
import { SourcesView } from "./SourcesView";
import { useRadarCounts, type RadarCounts } from "./useRadarCounts";
import { useRadarFilters } from "./useRadarFilters";
import { useRadarItems } from "./useRadarItems";
import { useRadarSources } from "./useRadarSources";

const EYEBROW = "RADAR DE CONTENIDO";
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

// The first screen of Atalaya: the radar of content, with its sections, filters and list.
// The clock is the one the requests and the dates of the rows read.
export function RadarPage({ clock = systemClock }: { clock?: Clock }) {
  const [filters, setFilters] = useRadarFilters();
  const counts = useRadarCounts(filters, clock);
  const sources = useRadarSources();
  const { section } = filters;
  // The list is empty under filters that are on: how many items the section has without them,
  // the total that "Limpiar filtros" would show.
  const emptyByFilters =
    section !== "sources" && counts[section] === 0 && hasActiveFilters(filters);
  const unfiltered = useRadarItems(
    queryOf(clearFilters(filters), section === "sources" ? "new" : section, DEFAULT_SORT),
    clock,
    emptyByFilters,
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <p className="font-sans text-xs font-semibold tracking-[1.4px] text-signal">
          {eyebrowText(filters, counts, emptyByFilters ? unfiltered.data?.total : undefined)}
        </p>
        <h1 className="font-display text-2xl text-text">Radar de contenido</h1>
      </header>
      <SectionBar
        active={section}
        counts={counts}
        onSelect={(selected) => {
          setFilters({ ...filters, section: selected });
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
                setFilters({ ...filters, section: "sources" });
              }}
            />
          )}
          <ItemsView
            filters={filters}
            section={section}
            onFiltersChange={setFilters}
            sources={sources.data}
            accounts={sources.data === undefined ? [] : accountsOf(sources.data)}
            clock={clock}
          />
        </>
      )}
    </div>
  );
}
