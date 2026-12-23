import { closedList } from "./closedList";
import { ApiError, readErrorCode, readJson, UNKNOWN_ERROR_CODE } from "./errors";
import type { paths } from "./schema";

export type Health = paths["/api/health"]["get"]["responses"]["200"]["content"]["application/json"];

// Tied to the generated type: it does not compile if core adds or removes a value.
const DATABASE_STATES = closedList<Health["database"]>()(["ok", "unavailable"]);

// Checks at runtime the shape of the generated `Health` type (src/api/schema.d.ts). Update it
// whenever that type changes, or the guard and the type drift apart.
function isHealth(body: unknown): body is Health {
  return (
    typeof body === "object" &&
    body !== null &&
    "status" in body &&
    body.status === "ok" &&
    "version" in body &&
    typeof body.version === "string" &&
    "database" in body &&
    DATABASE_STATES.some((state) => state === body.database)
  );
}

// How long to wait for core before giving up. A request that takes longer counts as no answer.
export const HEALTH_TIMEOUT_MS = 5_000;

export async function fetchHealth(): Promise<Health> {
  const response = await fetch("/api/health", { signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) });
  if (!response.ok) {
    throw new ApiError(await readErrorCode(response));
  }
  const body = await readJson(response);
  // Fail closed: a 200 that is not core's health body is reported, not shown as ok.
  if (!isHealth(body)) {
    throw new ApiError(UNKNOWN_ERROR_CODE);
  }
  return body;
}
