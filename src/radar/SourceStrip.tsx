import { TriangleAlert } from "lucide-react";

import type { RadarSource } from "../api/radar";
import { formatMoment } from "./format";
import { failureDetail, failureTitle, sourcesCount, summarizeSources } from "./sourceStatus";

interface SourceStripProps {
  sources: readonly RadarSource[];
  now: Date;
  onSeeSources: () => void;
}

// The strip above the list. It shows when a source failed, or when nothing was captured yet;
// when every source is fine there is nothing to say, so it is not drawn.
export function SourceStrip({ sources, now, onSeeSources }: SourceStripProps) {
  const summary = summarizeSources(sources);
  if (summary.total === 0) {
    return null;
  }
  if (summary.lastRunAt === null) {
    return (
      <div
        role="status"
        className="flex items-center gap-2.5 rounded-full border border-border bg-surface-hover px-3.5 py-2.5 font-sans text-sm text-text-muted"
      >
        {`Sin capturas todavía · ${sourcesCount(summary.total)} ${summary.total === 1 ? "configurada" : "configuradas"}`}
      </div>
    );
  }
  if (summary.error === 0) {
    return null;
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
