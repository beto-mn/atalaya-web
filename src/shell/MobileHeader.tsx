import type { ReactNode } from "react";

interface MobileHeaderProps {
  eyebrow: string;
  title: string;
  // What goes at the right of the brand row (the state of the API, the theme). Empty by default.
  actions?: ReactNode;
}

// The header of a page below 768 px: the brand, a place for controls at the right, and the
// eyebrow and title of the page.
export function MobileHeader({ eyebrow, title, actions }: MobileHeaderProps) {
  return (
    <header className="flex flex-col gap-3">
      <div className="flex min-h-9 items-center gap-2">
        <span
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full bg-signal shadow-[0_0_8px_var(--signal-glow)]"
        />
        <span className="font-display text-md tracking-[2px] text-text">ATALAYA</span>
        <span className="flex-1" />
        <div data-part="actions" className="flex shrink-0 items-center gap-2">
          {actions}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <p className="font-sans text-xs font-semibold tracking-[1.4px] text-signal">{eyebrow}</p>
        <h1 className="font-display text-xl text-text">{title}</h1>
      </div>
    </header>
  );
}
