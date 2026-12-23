import type { ReactNode } from "react";

interface CaptureSheetProps {
  // The id of the title inside `children`.
  titleId: string;
  children: ReactNode;
}

// The container of the form below 768 px: the Capture Sheet of the design. A bottom sheet 390
// wide, stuck to the bottom of the screen, with a 36 x 4 handle and 28 px corners at the top.
// The form gives it the rest of its paddings, the divider over the footer and its stacked buttons.
export function CaptureSheet({ titleId, children }: CaptureSheetProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="relative isolate flex w-[390px] max-w-full flex-col rounded-t-[28px] bg-surface-glass backdrop-blur-[24px]"
    >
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
      <div className="flex justify-center pt-2.5 pb-1">
        <span
          aria-hidden="true"
          data-part="handle"
          className="h-1 w-9 rounded-full bg-border-strong"
        />
      </div>
      {children}
    </div>
  );
}
