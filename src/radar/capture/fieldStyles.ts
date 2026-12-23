import type { CaptureLayout } from "./captureStatus";

// What the three fields of the form share, as the design's Input, Select and Note Field.
export const FIELD_HEIGHT: Record<CaptureLayout, string> = { dialog: "h-8", sheet: "h-10" };

const FIELD_BASE =
  "w-full rounded-md border bg-surface-2 font-sans text-base text-text outline-none placeholder:text-text-subtle disabled:opacity-60";
const FIELD_VALID =
  "border-border-input focus:border-action focus:shadow-[0_0_8px_var(--action-glow)]";
const FIELD_INVALID = "border-danger shadow-[0_0_8px_var(--danger-glow)]";

export function fieldLook(invalid: boolean): string {
  return `${FIELD_BASE} ${invalid ? FIELD_INVALID : FIELD_VALID}`;
}
