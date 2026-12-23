import type { ReactNode } from "react";

// The pill buttons of Inicio. `secondary` has a strong border and a fill; `ghost` has neither;
// `flush` is the ghost of the cards, with no horizontal padding and the main text color.
const LOOK = {
  secondary: "border border-border-strong bg-surface-hover px-3.5 text-text",
  ghost: "px-3.5 text-text-muted",
  flush: "px-0 text-text",
} as const;

interface PillButtonProps {
  variant: keyof typeof LOOK;
  onClick: () => void;
  children: ReactNode;
}

export function PillButton({ variant, onClick, children }: PillButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 self-start rounded-full py-2 font-sans text-base font-medium outline-none focus-visible:ring-2 focus-visible:ring-signal ${LOOK[variant]}`}
    >
      {children}
    </button>
  );
}
