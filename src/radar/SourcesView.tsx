import { CloudOff, TriangleAlert } from "lucide-react";
import { useState } from "react";

import type { RadarSource } from "../api/radar";
import { ApiError } from "../api/errors";
import { EmptyState } from "./EmptyState";
import { FilterChip } from "./FilterChip";
import { FilterSelect, type SelectOption } from "./FilterSelect";
import { NO_VALUE, formatMoment } from "./format";
import { SkeletonList } from "./SkeletonList";
import {
  capturedSources,
  SOURCE_GROUPS,
  SOURCES_CONFIG_TITLE,
  sourcePlatformLine,
  sourcesCount,
  summarizeSources,
} from "./sourceStatus";
import type { Clock } from "./clock";
import { useNarrowViewport } from "../shell/useNarrowViewport";
import { MobileSources } from "./MobileSources";
import { useRadarSources } from "./useRadarSources";

type Status = RadarSource["last_status"];

const GROUP_PREVIEW = 5;

const KIND_OPTIONS: SelectOption[] = [
  { value: "", label: "Todos" },
  ...SOURCE_GROUPS.map(({ kind, label }) => ({ value: kind, label })),
];
const STATUS_NAMES: Record<Status, string> = { ok: "Ok", error: "Con error", never: "Sin corrida" };
const STATUS_OPTIONS: SelectOption[] = [
  { value: "", label: "Todos" },
  ...(Object.keys(STATUS_NAMES) as Status[]).map((status) => ({
    value: status,
    label: STATUS_NAMES[status],
  })),
];

const BADGE: Record<Status, string> = {
  ok: "border-success text-success",
  error: "border-danger text-danger",
  never: "border-border text-text-muted",
};
const BADGE_TEXT: Record<Status, string> = { ok: "ok", error: "error", never: "sin corrida" };

// The codes core gives when it cannot read the file of sources.
const CONFIG_ERROR_CODES = ["sources_missing", "sources_invalid"];

function errorCodeOf(error: Error | null): string | null {
  return error instanceof ApiError ? error.errorCode : null;
}

function runText(source: RadarSource, now: Date): string {
  if (source.last_run_at === null) {
    return NO_VALUE;
  }
  const moment = formatMoment(source.last_run_at, now);
  return source.last_status === "error" ? `${moment} · falló` : moment;
}

function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 font-sans text-xs font-medium ${BADGE[status]}`}
    >
      {BADGE_TEXT[status]}
    </span>
  );
}

function ErrorCard({ source, now }: { source: RadarSource; now: Date }) {
  return (
    <article className="flex flex-col gap-1.5 rounded-[20px] border border-danger bg-danger-soft p-4">
      <div className="flex items-center gap-2.5">
        <h3 className="font-sans text-md font-semibold text-text">{source.name}</h3>
        <StatusBadge status="error" />
      </div>
      <p className="font-sans text-sm text-text-muted">
        {[source.account, sourcePlatformLine(source)].filter((part) => part !== null).join(" · ")}
      </p>
      <p className="font-mono text-xs text-text-muted">
        {[
          source.error_code,
          source.last_run_at === null ? null : formatMoment(source.last_run_at, now),
        ]
          .filter((part) => part !== null)
          .join(" · ")}
      </p>
    </article>
  );
}

function Summary({ sources, now }: { sources: readonly RadarSource[]; now: Date }) {
  const summary = summarizeSources(sources);
  return (
    <p className="flex flex-wrap gap-x-4 font-sans text-sm text-text-muted">
      <span className="font-medium text-text">{sourcesCount(summary.total)}</span>
      <span>{summary.ok} ok</span>
      <span>{summary.error} con error</span>
      <span>{summary.never} sin corrida todavía</span>
      {summary.lastRunAt !== null && (
        <span className="font-mono text-xs">
          última corrida {formatMoment(summary.lastRunAt, now)}
        </span>
      )}
    </p>
  );
}

function Group({ label, sources, now }: { label: string; sources: RadarSource[]; now: Date }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? sources : sources.slice(0, GROUP_PREVIEW);
  const hidden = sources.length - shown.length;
  return (
    <section aria-label={label} className="flex flex-col">
      <h3 className="py-2 font-sans text-sm font-semibold text-text">
        {label} <span className="font-mono text-xs text-text-subtle">{sources.length}</span>
      </h3>
      <table className="w-full text-left">
        <thead>
          <tr className="font-sans text-xs tracking-[1px] text-text-subtle">
            <th scope="col" className="py-1.5 font-semibold">
              FUENTE
            </th>
            <th scope="col" className="py-1.5 font-semibold">
              PLATAFORMA · MERCADO
            </th>
            <th scope="col" className="py-1.5 font-semibold">
              ÚLTIMA CORRIDA
            </th>
            <th scope="col" className="py-1.5 font-semibold">
              ESTADO
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((source) => (
            <tr key={source.id} className="border-t border-border font-sans text-sm text-text">
              <td className="py-2.5">{source.name}</td>
              <td className="py-2.5 text-text-muted">{sourcePlatformLine(source)}</td>
              <td className="py-2.5 font-mono text-xs text-text-muted">{runText(source, now)}</td>
              <td className="py-2.5">
                <StatusBadge status={source.last_status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => {
            setExpanded(true);
          }}
          className="self-start py-2 font-sans text-sm font-medium text-signal outline-none focus-visible:ring-2 focus-visible:ring-signal"
        >
          Mostrar {hidden} más de {label}
        </button>
      )}
    </section>
  );
}

export function SourcesView({ clock }: { clock: Clock }) {
  const narrow = useNarrowViewport();
  const sources = useRadarSources();
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");

  if (sources.isPending) {
    return <SkeletonList shape={narrow ? "card" : "row"} rows={3} />;
  }
  if (sources.isError) {
    const code = errorCodeOf(sources.error);
    const isConfig = code !== null && CONFIG_ERROR_CODES.includes(code);
    return (
      <EmptyState
        tone="danger"
        title={isConfig ? SOURCES_CONFIG_TITLE : "No se pudieron cargar las fuentes"}
        icon={isConfig ? TriangleAlert : CloudOff}
        action={{
          label: "Reintentar",
          onClick: () => {
            void sources.refetch();
          },
        }}
      >
        <p>
          {isConfig
            ? "El archivo de fuentes falta o no es válido. El radar no puede capturar hasta que se corrija."
            : "La API no respondió. Revisa que el servicio esté arriba y vuelve a intentar."}
        </p>
        {code !== null &&
          (narrow ? (
            <>
              <code className="mt-2 block font-mono text-xs text-danger">{code}</code>
              {code === "sources_missing" && (
                <span className="text-xs text-text-subtle">
                  o sources_invalid si el archivo tiene errores
                </span>
              )}
            </>
          ) : (
            <code className="mt-2 block font-mono text-sm text-text">{code}</code>
          ))}
      </EmptyState>
    );
  }

  const now = clock();
  const captured = capturedSources(sources.data);
  const visible = captured.filter(
    (source) =>
      (kind === "" || source.kind === kind) && (status === "" || source.last_status === status),
  );
  if (narrow) {
    return (
      <MobileSources
        sources={captured}
        visible={visible}
        status={status}
        onStatusChange={setStatus}
        now={now}
      />
    );
  }
  const failing = captured.filter((source) => source.last_status === "error");
  return (
    <div className="flex flex-col gap-6">
      <Summary sources={captured} now={now} />
      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect name="Tipo" value={kind} options={KIND_OPTIONS} onChange={setKind} />
        <FilterSelect name="Estado" value={status} options={STATUS_OPTIONS} onChange={setStatus} />
        <FilterChip
          active={status === "error"}
          onClick={() => {
            setStatus(status === "error" ? "" : "error");
          }}
        >
          Con error · {failing.length}
        </FilterChip>
        <span className="flex-1" />
        <span className="font-sans text-sm text-text-muted">{sourcesCount(visible.length)}</span>
      </div>
      {visible
        .filter((source) => source.last_status === "error")
        .map((source) => (
          <ErrorCard key={source.id} source={source} now={now} />
        ))}
      {SOURCE_GROUPS.map(({ kind: groupKind, label }) => {
        const group = visible.filter((source) => source.kind === groupKind);
        return group.length === 0 ? null : (
          <Group key={groupKind} label={label} sources={group} now={now} />
        );
      })}
    </div>
  );
}
