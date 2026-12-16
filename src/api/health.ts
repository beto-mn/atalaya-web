import type { paths } from "./schema";

export type Health = paths["/api/health"]["get"]["responses"]["200"]["content"]["application/json"];

// Used when the response is not the `{"error_code": "<code>"}` body that core always sends,
// for example a gateway error from the proxy in front of core.
export const UNKNOWN_ERROR_CODE = "unknown_error";

export class ApiError extends Error {
  readonly errorCode: string;

  constructor(errorCode: string) {
    super(`Request failed with error code ${errorCode}`);
    this.name = "ApiError";
    this.errorCode = errorCode;
  }
}

// Core's error codes are lowercase snake_case (e.g. "not_found"). Anything else is not trusted
// enough to be shown.
const ERROR_CODE_PATTERN = /^[a-z0-9_]+$/;

async function readJson(response: Response): Promise<unknown> {
  return response.json().catch(() => null) as Promise<unknown>;
}

async function readErrorCode(response: Response): Promise<string> {
  const body = await readJson(response);
  if (
    typeof body === "object" &&
    body !== null &&
    "error_code" in body &&
    typeof body.error_code === "string" &&
    ERROR_CODE_PATTERN.test(body.error_code)
  ) {
    return body.error_code;
  }
  return UNKNOWN_ERROR_CODE;
}

// Checks at runtime the shape of the generated `Health` type (src/api/schema.d.ts). Update it
// whenever that type changes, or the guard and the type drift apart.
function isHealth(body: unknown): body is Health {
  return (
    typeof body === "object" &&
    body !== null &&
    "status" in body &&
    body.status === "ok" &&
    "version" in body &&
    typeof body.version === "string"
  );
}

export async function fetchHealth(): Promise<Health> {
  const response = await fetch("/api/health");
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
