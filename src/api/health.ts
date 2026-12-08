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

async function readErrorCode(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (
    typeof body === "object" &&
    body !== null &&
    "error_code" in body &&
    typeof body.error_code === "string"
  ) {
    return body.error_code;
  }
  return UNKNOWN_ERROR_CODE;
}

export async function fetchHealth(): Promise<Health> {
  const response = await fetch("/api/health");
  if (!response.ok) {
    throw new ApiError(await readErrorCode(response));
  }
  return (await response.json()) as Health;
}
