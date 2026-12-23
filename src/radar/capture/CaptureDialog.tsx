import { useState, type ReactNode } from "react";

import { GlassCard } from "@/components/liquid-glass/glass-card";
import type { GlassOptics } from "@/components/liquid-glass/glass-layer";

import { shouldUseWebGlass } from "../../shell/capabilities";
import type { CaptureStatus } from "./captureStatus";

// The line of light at the top, 96 x 1: `action` while it waits and sends, `danger` when the
// client or core refuses, `signal` when the link is a duplicate.
const LED: Record<CaptureStatus, string> = {
  idle: "bg-action shadow-[0_0_8px_var(--action)]",
  sending: "bg-action shadow-[0_0_8px_var(--action)]",
  validation: "bg-danger shadow-[0_0_8px_var(--danger)]",
  rejected: "bg-danger shadow-[0_0_8px_var(--danger)]",
  network: "bg-danger shadow-[0_0_8px_var(--danger)]",
  duplicate: "bg-signal shadow-[0_0_8px_var(--signal)]",
};

// 440 wide and 24 of padding, 14 px corners (`radius-xl`).
const SURFACE = "relative flex w-110 max-w-full flex-col gap-5 rounded-xl p-6";
// The CSS look, permanent without WebGL2: the glass of the design (`surface-glass`) and a 24 px frost.
const CSS_GLASS = "isolate bg-surface-glass backdrop-blur-[24px]";
// The WebGL glass takes the host's fill, border, shadow and backdrop-filter away once it draws, so
// the edge and the shadow are children of the dialog and the host has no border of its own.
const WEBGL_GLASS = "border-0!";

// Frost of 24 and no rim lines: the dialog's edge is its own `border-strong`. Inferred: the
// design's refraction (30) and depth (12) have no unit in the glass's options, so its defaults
// stay; they are checked by eye.
const GLASS_BLUR = 24;
const GLASS_OPTICS: GlassOptics = { borderAlpha: 0, outlineAlpha: 0, saturation: 1 };

interface CaptureDialogProps {
  status: CaptureStatus;
  // The id of the title inside `children`.
  titleId: string;
  children: ReactNode;
  // Forces the WebGL glass (`true`) or the CSS look (`false`). By default it follows the
  // browser: WebGL2 present and no request for reduced motion.
  glass?: boolean;
}

// The container of the form from 768 px up, on the scrim: the Capture Dialog of the design. It
// is clear glass (the card of Liquid Glass) when the browser can draw it.
export function CaptureDialog({ status, titleId, children, glass }: CaptureDialogProps) {
  const [detected] = useState(() => glass === undefined && shouldUseWebGlass());
  const common = { role: "dialog", "aria-modal": true, "aria-labelledby": titleId } as const;
  const content = (
    <>
      <span
        aria-hidden="true"
        data-part="shadow"
        className="pointer-events-none absolute inset-0 -z-2 rounded-[inherit] shadow-[0_20px_60px_var(--shadow)]"
      />
      <span
        aria-hidden="true"
        data-part="edge"
        className="pointer-events-none absolute inset-0 rounded-[inherit] border border-border-strong"
      />
      <span
        aria-hidden="true"
        data-part="led"
        className={`pointer-events-none absolute top-0 left-1/2 h-px w-24 -translate-x-1/2 ${LED[status]}`}
      />
      {children}
    </>
  );

  if (glass ?? detected) {
    return (
      <GlassCard
        material="clear"
        blur={GLASS_BLUR}
        optics={GLASS_OPTICS}
        className={`${SURFACE} ${WEBGL_GLASS}`}
        {...common}
      >
        {content}
      </GlassCard>
    );
  }
  return (
    <div className={`${SURFACE} ${CSS_GLASS}`} {...common}>
      {content}
    </div>
  );
}
