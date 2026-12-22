// Used when the response is not the `{"error_code": "<code>"}` body that core always sends,
// for example a gateway error from the proxy in front of core.
export const UNKNOWN_ERROR_CODE = "unknown_error";

export class ApiError extends Error {
  readonly errorCode: string;
  // The HTTP status of the response, when the error comes from one.
  readonly status: number | undefined;

  constructor(errorCode: string, status?: number) {
    super(`Request failed with error code ${errorCode}`);
    this.name = "ApiError";
    this.errorCode = errorCode;
    this.status = status;
  }
}

// `POST /api/radar/items` answers 409 when the link is already in the radar, and says which item
// has it.
export class DuplicateItemError extends ApiError {
  readonly existingId: string;

  constructor(existingId: string) {
    super("duplicate", 409);
    this.name = "DuplicateItemError";
    this.existingId = existingId;
  }
}

// Core's error codes are lowercase snake_case (e.g. "not_found"). Anything else is not trusted
// enough to be shown.
const ERROR_CODE_PATTERN = /^[a-z0-9_]+$/;

export async function readJson(response: Response): Promise<unknown> {
  return response.json().catch(() => null) as Promise<unknown>;
}

export async function readErrorCode(response: Response): Promise<string> {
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
