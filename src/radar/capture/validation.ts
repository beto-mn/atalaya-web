import type { ManualCapture, ManualPlatform } from "../../api/radar";

export const URL_ERROR = "La URL debe empezar con https://";
export const PLATFORM_ERROR = "Elige una plataforma";

export interface CaptureValues {
  url: string;
  platform: ManualPlatform | undefined;
  note: string;
}

// The message of each field that is not valid. A field that is fine has none.
export interface CaptureErrors {
  url?: string;
  platform?: string;
}

export type CaptureValidation =
  { valid: true; capture: ManualCapture } | { valid: false; errors: CaptureErrors };

function isHttpsUrl(text: string): boolean {
  if (!/^https:\/\//i.test(text)) {
    return false;
  }
  try {
    return new URL(text).protocol === "https:";
  } catch {
    return false;
  }
}

// The checks of the client: an `https` URL that parses, and a platform. Core decides the rest
// (credentials, length, duplicates), so what it refuses comes back as a 422.
export function validateCapture({ url, platform, note }: CaptureValues): CaptureValidation {
  const trimmedUrl = url.trim();
  const errors: CaptureErrors = {};
  if (!isHttpsUrl(trimmedUrl)) {
    errors.url = URL_ERROR;
  }
  if (platform === undefined) {
    errors.platform = PLATFORM_ERROR;
  }
  if (errors.url !== undefined || platform === undefined) {
    return { valid: false, errors };
  }
  const trimmedNote = note.trim();
  return {
    valid: true,
    capture:
      trimmedNote === ""
        ? { url: trimmedUrl, platform }
        : { url: trimmedUrl, platform, note: trimmedNote },
  };
}
