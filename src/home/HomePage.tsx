import { Radar } from "lucide-react";

import { EmptyState } from "../radar/EmptyState";
import { systemClock, type Clock } from "../radar/clock";
import { parseFilters, type RadarFilters, withSection } from "../radar/filters";
import { formatEyebrowDay } from "../radar/format";
import { SkeletonList } from "../radar/SkeletonList";
import { PageHeader } from "../shell/PageHeader";
import { PillButton } from "./PillButton";
import { SourceAlert } from "./SourceAlert";
import { SummaryCards } from "./SummaryCards";
import { TopHits } from "./TopHits";
import { useRadarSummary } from "./useRadarSummary";

interface HomePageProps {
  clock?: Clock;
  // Opens the radar with these filters.
  onOpenRadar: (filters: RadarFilters) => void;
}

// What each link of Inicio opens, over the view's defaults. The two lists of the cards ask for
// every date, so they hold the number the card shows; the hits keep the 7 days of the card.
const DEFAULT_FILTERS = parseFilters(new URLSearchParams());
const TO_REVIEW: RadarFilters = { ...withSection(DEFAULT_FILTERS, "new"), datePreset: "all" };
const IDEAS: RadarFilters = { ...withSection(DEFAULT_FILTERS, "ideas"), datePreset: "all" };
const HITS: RadarFilters = {
  ...withSection(DEFAULT_FILTERS, "all"),
  hitsOnly: true,
  datePreset: "7d",
};
const SOURCES: RadarFilters = withSection(DEFAULT_FILTERS, "sources");

// The first screen of Atalaya: a summary of each module. Today only the radar of content has one.
export function HomePage({ clock = systemClock, onOpenRadar }: HomePageProps) {
  const summary = useRadarSummary();
  const now = clock();

  const openRadar = (filters: RadarFilters) => () => {
    onOpenRadar(filters);
  };

  function body() {
    if (summary.isPending) {
      return <SkeletonList rows={3} />;
    }
    if (summary.isError) {
      return (
        <EmptyState
          tone="danger"
          title="No se pudo cargar el resumen"
          action={{
            label: "Reintentar",
            onClick: () => {
              void summary.refetch();
            },
          }}
        >
          La API no respondió. Revisa que el servicio esté arriba y vuelve a intentar.
        </EmptyState>
      );
    }
    const { data } = summary;
    const { counts } = data;
    const alert = (
      <SourceAlert sources={data.sources} now={now} onSeeSources={openRadar(SOURCES)} />
    );
    if (counts.unreviewed + counts.idea + counts.discarded === 0) {
      return (
        <>
          {alert}
          <EmptyState title="Todavía no hay capturas">
            Las fuentes corren una vez al día. Cuando la primera corrida termine, el resumen
            aparecerá aquí.
          </EmptyState>
        </>
      );
    }
    return (
      <>
        {alert}
        <div className="flex items-center gap-2.5">
          <Radar size={16} aria-hidden="true" className="text-action" />
          <h2 className="font-sans text-lg font-medium text-text">Radar de contenido</h2>
          <span className="flex-1" />
          <PillButton variant="secondary" onClick={openRadar(DEFAULT_FILTERS)}>
            Abrir radar
          </PillButton>
        </div>
        <SummaryCards
          summary={data}
          onReview={openRadar(TO_REVIEW)}
          onSeeHits={openRadar(HITS)}
          onSeeIdeas={openRadar(IDEAS)}
        />
        <TopHits items={data.top_hits} now={now} />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-md:gap-4">
      <PageHeader eyebrow={`ATALAYA · ${formatEyebrowDay(now)}`} title="Inicio" />
      {body()}
    </div>
  );
}
