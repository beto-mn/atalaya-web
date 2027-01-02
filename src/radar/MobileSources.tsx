import {
  ChevronDown,
  CircleAlert,
  Rss,
  SquarePlay,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import type { RadarSource } from "../api/radar";
import { FilterChip } from "./FilterChip";
import { formatMoment, NO_VALUE } from "./format";
import { PlatformMark } from "./PlatformMark";
import {
  SOURCE_GROUPS,
  sourcePlatformLine,
  sourcesCount,
  summarizeSources,
  type SourceKind,
} from "./sourceStatus";
import { TOUCH_AREA_GLYPH } from "./touchArea";

type Status = RadarSource["last_status"];

const GROUP_ICONS: Record<SourceKind, LucideIcon> = {
  youtube: SquarePlay,
  rss: Rss,
  trends: TrendingUp,
};
// The sources a group shows before "Mostrar N más", as in the desktop.
const GROUP_PREVIEW = 5;

const DOT: Record<Status, string> = {
  ok: "bg-success",
  error: "bg-danger",
  never: "bg-text-subtle",
};

// "@canal.ejemplo · YouTube · EE. UU.": the account, when the source has one, and its platform.
function accountLine(source: RadarSource): string {
  return [source.account, sourcePlatformLine(source)].filter((part) => part !== null).join(" · ");
}

function ErrorCard({ source, now }: { source: RadarSource; now: Date }) {
  return (
    <article className="flex flex-col gap-2 rounded-[20px] border border-danger bg-surface p-3">
      <div className="flex items-center gap-2.5">
        {source.platform !== null && <PlatformMark platform={source.platform} />}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="font-sans text-md font-semibold break-words text-text">{source.name}</h3>
          <p className="font-sans text-xs break-words text-text-subtle">{accountLine(source)}</p>
        </div>
        <span className="flex flex-none items-center gap-1.5 rounded-full border border-danger px-2 py-[3px] font-sans text-xs font-semibold text-danger">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-danger" />
          Error
        </span>
      </div>
      <div className="flex items-center gap-[5px]">
        <CircleAlert size={14} aria-hidden="true" className="flex-none text-danger" />
        {source.error_code !== null && (
          <span className="font-mono text-sm font-medium break-all text-danger">
            {source.error_code}
          </span>
        )}
        {source.last_run_at !== null && (
          <span className="font-mono text-xs text-text-subtle">
            {formatMoment(source.last_run_at, now)}
          </span>
        )}
      </div>
    </article>
  );
}

// What a row says on its right: when it ran, that it never did, or the code of its error.
function RowResult({ source, now }: { source: RadarSource; now: Date }) {
  if (source.last_status === "error") {
    return (
      <span className="font-mono text-xs break-all text-danger">
        {source.error_code ?? NO_VALUE}
      </span>
    );
  }
  if (source.last_status === "never" || source.last_run_at === null) {
    return <span className="font-sans text-xs text-text-subtle">sin corrida todavía</span>;
  }
  return (
    <span className="font-mono text-xs text-text-muted">
      {formatMoment(source.last_run_at, now)}
    </span>
  );
}

function Group({
  label,
  icon: Icon,
  sources,
  now,
}: {
  label: string;
  icon: LucideIcon;
  sources: RadarSource[];
  now: Date;
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? sources : sources.slice(0, GROUP_PREVIEW);
  const hidden = sources.length - shown.length;
  return (
    <section aria-label={label} className="flex flex-col gap-1">
      <div className="flex items-center gap-2 px-1">
        <Icon size={14} aria-hidden="true" className="text-text-muted" />
        <h3 className="font-sans text-xs font-semibold text-text-muted">
          {label.toUpperCase()}{" "}
          <span className="font-mono font-normal text-text-subtle">{sources.length}</span>
        </h3>
        <span className="flex-1" />
        {hidden > 0 && (
          <button
            type="button"
            aria-label={`Mostrar ${String(hidden)} más de ${label}`}
            onClick={() => {
              setExpanded(true);
            }}
            className={`flex items-center gap-1 font-sans text-xs font-medium text-signal outline-none focus-visible:ring-2 focus-visible:ring-signal ${TOUCH_AREA_GLYPH}`}
          >
            Mostrar {hidden} más
            <ChevronDown size={12} aria-hidden="true" />
          </button>
        )}
      </div>
      <ul className="flex flex-col divide-y divide-border rounded-[20px] border border-border bg-surface px-4 py-0.5">
        {shown.map((source) => (
          <li key={source.id} className="flex items-center gap-2.5 py-2">
            <span
              aria-hidden="true"
              data-status={source.last_status}
              className={`size-2 flex-none rounded-full ${DOT[source.last_status]}`}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-sans text-sm font-medium break-words text-text">
                {source.name}
              </span>
              <span className="font-sans text-xs break-words text-text-subtle">
                {accountLine(source)}
              </span>
            </div>
            <RowResult source={source} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// "22 fuentes · 1 con error · última corrida hoy 07:02".
function summaryText(sources: readonly RadarSource[], now: Date): string {
  const summary = summarizeSources(sources);
  return [
    sourcesCount(summary.total),
    summary.error > 0 ? `${String(summary.error)} con error` : null,
    summary.lastRunAt === null ? null : `última corrida ${formatMoment(summary.lastRunAt, now)}`,
  ]
    .filter((part) => part !== null)
    .join(" · ");
}

interface MobileSourcesProps {
  // The sources that are captured (not the manual one).
  sources: readonly RadarSource[];
  // The ones the filters of the view leave.
  visible: readonly RadarSource[];
  // The state the list is filtered by: "" for all of them, or "error".
  status: string;
  onStatusChange: (status: string) => void;
  now: Date;
}

// The sources on the narrow screens (the design's Fuentes): a summary, two chips, the cards of
// the sources that failed and the rest in a card for each kind. Each row has what the table of
// the desktop has, in two lines.
export function MobileSources({
  sources,
  visible,
  status,
  onStatusChange,
  now,
}: MobileSourcesProps) {
  const failing = sources.filter((source) => source.last_status === "error");
  return (
    <div className="flex flex-col gap-2">
      <p className="font-sans text-sm font-medium text-text">{summaryText(sources, now)}</p>
      <div className="flex gap-2">
        <FilterChip
          active={status === ""}
          onClick={() => {
            onStatusChange("");
          }}
        >
          Todas · {sources.length}
        </FilterChip>
        <FilterChip
          active={status === "error"}
          onClick={() => {
            onStatusChange("error");
          }}
        >
          Con error · {failing.length}
        </FilterChip>
      </div>
      {visible
        .filter((source) => source.last_status === "error")
        .map((source) => (
          <ErrorCard key={source.id} source={source} now={now} />
        ))}
      {SOURCE_GROUPS.map(({ kind, label }) => {
        const group = visible.filter((source) => source.kind === kind);
        return group.length === 0 ? null : (
          <Group key={kind} label={label} icon={GROUP_ICONS[kind]} sources={group} now={now} />
        );
      })}
    </div>
  );
}
