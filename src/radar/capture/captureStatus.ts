import { ApiError, DuplicateItemError } from "../../api/errors";

// The form's state: what the container draws (the color of its line) and what the form shows.
// `validation`: a field of the client is wrong. `duplicate`, `rejected` (422) and `network` are
// the answers that stop a capture.
export type CaptureStatus =
  "idle" | "validation" | "sending" | "duplicate" | "rejected" | "network";

export type CaptureFailure = "duplicate" | "rejected" | "network";

// A 409 with the id of the item is a duplicate. Any other answer of core (a 422, a refused
// origin, a 500, a 409 with a body that is not the duplicate one) is a link core refused. The
// failure to reach core, with no answer at all, is the only one shown as a network failure.
export function failureOfError(error: Error): CaptureFailure {
  if (error instanceof DuplicateItemError) {
    return "duplicate";
  }
  return error instanceof ApiError ? "rejected" : "network";
}

export type CaptureLayout = "dialog" | "sheet";

// The notice that a status shows, if it has one.
export function failureOfStatus(status: CaptureStatus): CaptureFailure | null {
  return status === "duplicate" || status === "rejected" || status === "network" ? status : null;
}
