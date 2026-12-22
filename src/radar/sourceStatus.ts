import type { RadarSource } from "../api/radar";

// `GET /api/radar/sources` always lists the fixed `manual` source, which no job captures and
// which is always "never". The view counts and shows only the sources that are captured.
export function capturedSources(sources: readonly RadarSource[]): RadarSource[] {
  return sources.filter((source) => source.kind !== "manual");
}

export interface SourcesSummary {
  total: number;
  ok: number;
  error: number;
  never: number;
  // The most recent `last_run_at` of any source, or null when none has run.
  lastRunAt: string | null;
  failing: RadarSource[];
}

export function summarizeSources(sources: readonly RadarSource[]): SourcesSummary {
  const captured = capturedSources(sources);
  const runs = captured.flatMap((source) =>
    source.last_run_at === null ? [] : [source.last_run_at],
  );
  return {
    total: captured.length,
    ok: captured.filter((source) => source.last_status === "ok").length,
    error: captured.filter((source) => source.last_status === "error").length,
    never: captured.filter((source) => source.last_status === "never").length,
    // ISO text in UTC (`Z`), so the latest sorts last as text.
    lastRunAt: runs.length === 0 ? null : (runs.toSorted().at(-1) ?? null),
    failing: captured.filter((source) => source.last_status === "error"),
  };
}

// The accounts of the sources for the Cuenta filter: not null and not repeated.
export function accountsOf(sources: readonly RadarSource[]): string[] {
  const accounts = capturedSources(sources).flatMap((source) =>
    source.account === null ? [] : [source.account],
  );
  return [...new Set(accounts)];
}

// "1 fuente", "22 fuentes".
export function sourcesCount(count: number): string {
  return `${String(count)} ${count === 1 ? "fuente" : "fuentes"}`;
}
