import { Rss, TriangleAlert } from "lucide-react";

import type { RadarSource } from "../api/radar";
import { useNarrowViewport } from "../shell/useNarrowViewport";
import { formatMoment } from "./format";
import { TOUCH_AREA_GLYPH } from "./touchArea";
import { failureDetail, failureTitle, sourcesCount, summarizeSources } from "./sourceStatus";

interface SourceStripProps {
  sources: readonly RadarSource[];
  now: Date;
  onSeeSources: () => void;
}

const COMPACT_LOOK = {
  warning: "border-warning bg-warning-soft",
  neutral: "border-border bg-surface",
} as const;

// The strip of the narrow screens (the design's Source Strip Compact): two lines, and "Ver" to
// go to the sources.
function CompactStrip({
  tone,
  title,
  detail,
  onSeeSources,
}: {
  tone: keyof typeof COMPACT_LOOK;
  title: string;
  detail: string;
  onSeeSources: () => void;
}) {
  return (
    <div
      role="status"
      className={`flex items-center gap-2.5 rounded-full border px-3 py-2.5 ${COMPACT_LOOK[tone]}`}
    >
      {tone === "warning" ? (
        <TriangleAlert size={16} aria-hidden="true" className="flex-none text-warning" />
      ) : (
        <Rss size={16} aria-hidden="true" className="flex-none text-text-muted" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-sans text-sm font-semibold text-text">{title}</span>
        <span className="truncate font-sans text-xs text-text-muted">{detail}</span>
      </div>
      <button
        type="button"
        onClick={onSeeSources}
        className={`flex-none font-sans text-sm font-medium text-signal outline-none focus-visible:ring-2 focus-visible:ring-signal ${TOUCH_AREA_GLYPH}`}
      >
        Ver
      </button>
    </div>
  );
}

// The strip above the list. It shows when a source failed, or when nothing was captured yet;
// when every source is fine there is nothing to say, so it is not drawn.
export function SourceStrip({ sources, now, onSeeSources }: SourceStripProps) {
  const narrow = useNarrowViewport();
  const summary = summarizeSources(sources);
  if (summary.total === 0) {
    return null;
  }
  if (summary.lastRunAt === null) {
    const configured = `${sourcesCount(summary.total)} ${summary.total === 1 ? "configurada" : "configuradas"}`;
    return narrow ? (
      <CompactStrip
        tone="neutral"
        title="Sin capturas todavía"
        detail={configured}
        onSeeSources={onSeeSources}
      />
    ) : (
      <div
        role="status"
        className="flex items-center gap-2.5 rounded-full border border-border bg-surface-hover px-3.5 py-2.5 font-sans text-sm text-text-muted"
      >
        {`Sin capturas todavía · ${configured}`}
      </div>
    );
  }
  if (summary.error === 0) {
    return null;
  }
  if (narrow) {
    return (
      <CompactStrip
        tone="warning"
        title={failureTitle(summary.failing.length)}
        detail={failureDetail(summary.failing, now)}
        onSeeSources={onSeeSources}
      />
    );
  }
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-2.5 rounded-full border border-warning bg-warning-soft px-3.5 py-2.5"
    >
      <TriangleAlert size={16} aria-hidden="true" className="text-warning" />
      <span className="font-sans text-sm font-semibold text-text">
        {failureTitle(summary.failing.length)}
      </span>
      <span className="font-sans text-sm font-normal text-text-muted">
        {failureDetail(summary.failing, now)}
      </span>
      <span className="flex-1" />
      <span className="font-mono text-xs text-text-muted">
        Última captura: {formatMoment(summary.lastRunAt, now)} · {summary.ok} de {summary.total} ok
      </span>
      <button
        type="button"
        onClick={onSeeSources}
        className="font-sans text-sm font-medium text-signal outline-none focus-visible:ring-2 focus-visible:ring-signal"
      >
        Ver fuentes
      </button>
    </div>
  );
}
