import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";

import { useModalBehavior } from "./useModalBehavior";

type SheetVariant = "glass" | "solid" | "cover";

interface BottomSheetProps {
  // The id of the title inside `children`, which names the dialog.
  labelledBy: string;
  // What Escape does; `null` when the sheet cannot be closed (while a form sends).
  onClose: (() => void) | null;
  // A tap on the scrim. Without it the scrim does not close the sheet.
  onScrimClick?: () => void;
  // `glass`: translucent, 28 px corners, over the whole screen with a scrim that covers the tab
  // bar (the capture form). `solid`: opaque, 20 px corners, resting on the tab bar, whose
  // scrim stays under the bar (the "Más" sheet). `cover`: opaque, 28 px corners, over the whole
  // screen with a scrim that covers the tab bar (the sheets of the filters, the note and the help).
  variant?: SheetVariant;
  children: ReactNode;
}

// The sheet is never taller than the screen minus a margin (3 rem), and what does not fit scrolls
// inside it. `dvh` follows the browser's own bars; the safe area keeps the buttons off the home
// bar. Tailwind reads classes as plain text, so each one is written out whole.
// Each look sets its own `position`: two position utilities on one element are settled by the
// order of the stylesheet, not by the order of the classes.
const PANEL = "isolate flex w-[390px] max-w-full flex-col outline-none";

const LOOKS: Record<SheetVariant, { panel: string; grabberRow: string; grabber: string }> = {
  glass: {
    panel:
      "relative max-h-[calc(100dvh-3rem)] rounded-t-[28px] bg-surface-glass pb-[env(safe-area-inset-bottom)] backdrop-blur-[24px]",
    grabberRow: "pt-2.5 pb-1",
    grabber: "w-9",
  },
  cover: {
    panel:
      "relative max-h-[calc(100dvh-3rem)] rounded-t-[28px] border border-b-0 border-border bg-surface pb-[env(safe-area-inset-bottom)]",
    grabberRow: "pt-2.5 pb-1",
    grabber: "w-9",
  },
  solid: {
    // Over the tab bar, whose frame is 104 px tall: the sheet ends 68 px from the bottom.
    panel:
      "fixed bottom-[calc(68px+env(safe-area-inset-bottom))] left-1/2 z-45 max-h-[calc(100dvh-68px-env(safe-area-inset-bottom)-3rem)] -translate-x-1/2 rounded-t-[20px] border border-b-0 border-border bg-surface",
    grabberRow: "pt-2.5 pb-2",
    grabber: "w-10",
  },
};

// A sheet that comes up from the bottom of the screen: scrim, grabber, a dialog that keeps the
// focus inside and closes with Escape, and a body that scrolls when the screen is short.
export function BottomSheet({
  labelledBy,
  onClose,
  onScrimClick,
  variant = "glass",
  children,
}: BottomSheetProps) {
  const panel = useRef<HTMLDivElement>(null);
  useModalBehavior(panel, onClose);
  // A sheet with no field that takes the focus itself takes it, so Escape and Tab work from the start.
  useEffect(() => {
    if (!panel.current?.contains(document.activeElement)) {
      panel.current?.focus();
    }
  }, []);
  const look = LOOKS[variant];
  // The scrim of a sheet over the whole screen holds the sheet, so a tap inside it reaches the
  // scrim too.
  const tapScrim = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onScrimClick?.();
    }
  };

  const sheet = (
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      tabIndex={-1}
      className={`${PANEL} ${look.panel}`}
    >
      {variant === "glass" && (
        <>
          <span
            aria-hidden="true"
            data-part="shadow"
            className="pointer-events-none absolute inset-0 -z-2 rounded-[inherit] shadow-[0_-20px_60px_var(--shadow)]"
          />
          <span
            aria-hidden="true"
            data-part="edge"
            className="pointer-events-none absolute inset-0 rounded-[inherit] border border-b-0 border-border-strong"
          />
        </>
      )}
      <div className={`flex shrink-0 justify-center ${look.grabberRow}`}>
        <span
          aria-hidden="true"
          data-part="handle"
          className={`h-1 rounded-full bg-border-strong ${look.grabber}`}
        />
      </div>
      <div data-part="body" className="min-h-0 flex-1 overflow-y-auto">
        {children}
      </div>
    </div>
  );

  if (variant !== "solid") {
    return (
      <div
        data-part="scrim"
        onClick={tapScrim}
        className="fixed inset-0 z-50 flex items-end justify-center bg-scrim"
      >
        {sheet}
      </div>
    );
  }
  return (
    <>
      <div data-part="scrim" onClick={tapScrim} className="fixed inset-0 z-30 bg-scrim" />
      {sheet}
    </>
  );
}
