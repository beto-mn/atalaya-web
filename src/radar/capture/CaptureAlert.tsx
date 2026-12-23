import { ArrowRight, CircleAlert, CopyCheck, WifiOff, type LucideIcon } from "lucide-react";

import type { CaptureFailure } from "./captureStatus";

const ALERTS: Record<
  CaptureFailure,
  { icon: LucideIcon; text: string; look: string; iconLook: string; textLook: string }
> = {
  duplicate: {
    icon: CopyCheck,
    text: "Este link ya está en tu radar",
    look: "bg-ambient-signal",
    iconLook: "text-signal",
    textLook: "font-semibold",
  },
  rejected: {
    icon: CircleAlert,
    text: "El servidor rechazó el link. Revisa la URL y la plataforma.",
    look: "bg-danger-soft",
    iconLook: "text-danger",
    textLook: "font-medium",
  },
  network: {
    icon: WifiOff,
    text: "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.",
    look: "bg-danger-soft",
    iconLook: "text-danger",
    textLook: "font-medium",
  },
};

interface CaptureAlertProps {
  kind: CaptureFailure;
  // "Ver elemento →": only the duplicate has it.
  onViewExisting: () => void;
}

// The notice inside the form when the capture stops (the design's Capture Alert): 12 of padding,
// the icon and then the message. A duplicate has the secondary button "Ver elemento" below its
// message, and does not show the link that was saved: core's 409 only says which item has it.
export function CaptureAlert({ kind, onViewExisting }: CaptureAlertProps) {
  const { icon: Icon, text, look, iconLook, textLook } = ALERTS[kind];
  return (
    <div
      role={kind === "duplicate" ? "status" : "alert"}
      className={`flex items-start gap-2.5 rounded-lg p-3 ${look}`}
    >
      <Icon size={16} aria-hidden="true" className={`shrink-0 ${iconLook}`} />
      <div className="flex flex-1 flex-col items-start gap-2">
        <span className={`font-sans text-sm text-text ${textLook}`}>{text}</span>
        {kind === "duplicate" && (
          <button
            type="button"
            onClick={onViewExisting}
            className="flex items-center gap-1.5 rounded-full border border-border-strong bg-surface-hover px-3.5 py-2 font-sans text-base font-semibold text-text outline-none focus-visible:ring-2 focus-visible:ring-signal"
          >
            Ver elemento
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
