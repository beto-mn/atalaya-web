import type { RadarSource } from "../api/radar";
import { formatAgo, NO_VALUE, sourceLine } from "./format";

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

export type SourceKind = Exclude<RadarSource["kind"], "manual">;

// The groups of the list of sources, in the order of the design. There is no group for manual
// captures.
export const SOURCE_GROUPS: readonly { kind: SourceKind; label: string }[] = [
  { kind: "youtube", label: "YouTube" },
  { kind: "rss", label: "RSS" },
  { kind: "trends", label: "Tendencias" },
];

// "YouTube · EE. UU.": the platform and market of a source; a source with no platform has none.
export function sourcePlatformLine(source: RadarSource): string {
  return source.platform === null ? NO_VALUE : sourceLine(source.platform, source.market);
}

// "1 fuente", "22 fuentes".
export function sourcesCount(count: number): string {
  return `${String(count)} ${count === 1 ? "fuente" : "fuentes"}`;
}

// What the strips and the sources view say when core cannot read the sources file.
export const SOURCES_CONFIG_TITLE = "No se pudo leer la configuración de fuentes";

// The sources the strips list: what a failing source needs to say why it failed.
type FailingLike = Pick<RadarSource, "name" | "error_code" | "last_run_at">;

// "2 fuentes con error".
export function failureTitle(count: number): string {
  return `${sourcesCount(count)} con error`;
}

// ["Example Feed y 1 más", "fetch_error", "hace 3 h"]: the first source and how many more, why
// it failed and when. A part core does not have is left out.
export function failureParts(failing: readonly FailingLike[], now: Date): string[] {
  const [first] = failing;
  if (first === undefined) {
    return [];
  }
  const count = failing.length;
  const parts = [
    count === 1 ? first.name : `${first.name} y ${String(count - 1)} más`,
    first.error_code,
    first.last_run_at === null ? null : formatAgo(first.last_run_at, now),
  ];
  return parts.filter((part) => part !== null);
}

// The parts of `failureParts` as one line: "Example Feed y 1 más · fetch_error · hace 3 h".
export function failureDetail(failing: readonly FailingLike[], now: Date): string {
  return failureParts(failing, now).join(" · ");
}
