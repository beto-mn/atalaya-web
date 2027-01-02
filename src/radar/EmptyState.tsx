import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useNarrowViewport } from "../shell/useNarrowViewport";
import { TOUCH_AREA_36 } from "./touchArea";

interface EmptyStateAction {
  label: string;
  onClick: () => void;
}

interface EmptyStateProps {
  title: string;
  children: ReactNode;
  // An error is announced; its border is `danger`.
  tone?: "neutral" | "danger";
  // The icon of the state, in a disc above the title; only the narrow screens draw it.
  icon?: LucideIcon;
  // The action of the state ("Reintentar", "Limpiar filtros").
  action?: EmptyStateAction;
  // A second action, the one that leads on: it comes after `action` and is filled.
  primaryAction?: EmptyStateAction;
}

const LOOK = { neutral: "border-border", danger: "border-danger" } as const;
const DISC = {
  neutral: "bg-surface-hover text-text-muted",
  danger: "bg-danger-soft text-danger",
} as const;
const BUTTON = `rounded-full px-4 py-2 font-sans text-md font-medium outline-none focus-visible:ring-2 focus-visible:ring-signal max-md:px-3.5 max-md:text-base max-md:font-semibold`;

export function EmptyState({
  title,
  children,
  tone = "neutral",
  icon: Icon,
  action,
  primaryAction,
}: EmptyStateProps) {
  const narrow = useNarrowViewport();
  return (
    <section
      role={tone === "danger" ? "alert" : "status"}
      className={`flex min-h-[440px] flex-col items-center justify-center gap-3 rounded-[20px] border bg-surface-2 p-10 text-center max-md:min-h-[380px] max-md:p-6 ${LOOK[tone]}`}
    >
      {narrow && Icon !== undefined && (
        <span
          aria-hidden="true"
          className={`flex size-13 items-center justify-center rounded-full ${DISC[tone]}`}
        >
          <Icon size={22} />
        </span>
      )}
      <h2 className="font-sans text-xl font-semibold text-text max-md:text-lg">{title}</h2>
      <div className="max-w-[480px] font-sans text-md text-text-muted max-md:text-sm">
        {children}
      </div>
      {(action !== undefined || primaryAction !== undefined) && (
        <div className="mt-2 flex gap-2.5 max-md:mt-0 max-md:pt-1.5">
          {action !== undefined && (
            <button
              type="button"
              onClick={action.onClick}
              className={`${BUTTON} border border-border bg-surface-hover text-text ${TOUCH_AREA_36}`}
            >
              {action.label}
            </button>
          )}
          {primaryAction !== undefined && (
            <button
              type="button"
              onClick={primaryAction.onClick}
              className={`${BUTTON} bg-action text-action-fg ${TOUCH_AREA_36}`}
            >
              {primaryAction.label}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
