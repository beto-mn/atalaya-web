import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface BarItemProps {
  icon: LucideIcon;
  label: string;
  active: boolean;
  onSelect: () => void;
  // Inside the compact bar: every tab shows its icon and `caption` (the name of the active one,
  // the count of the others) instead of `label`. The name of the tab is always `label`.
  compact?: boolean;
  caption?: ReactNode;
}

const BASE =
  "flex items-center gap-2 rounded-full px-3.5 py-2 font-sans text-md outline-none focus-visible:ring-2 focus-visible:ring-signal";

// 42 px tall like the design; the hit area reaches a pixel past each side.
const COMPACT_BASE =
  "relative flex h-[42px] items-center justify-center rounded-full font-sans outline-none before:absolute before:-inset-px before:content-[''] focus-visible:ring-2 focus-visible:ring-signal";

const STATE = {
  default: "text-text-muted font-normal",
  active:
    "fade-outline [--fade-outline-color:var(--signal)] shadow-ambient-signal text-text font-medium",
} as const;

const COMPACT_STATE = {
  default: "min-w-0 flex-1 flex-col gap-0.5 text-text-muted",
  active:
    "shrink-0 gap-[7px] px-3.5 fade-outline [--fade-outline-color:var(--signal)] shadow-ambient-signal text-sm font-semibold text-text",
} as const;

export function BarItem({ icon: Icon, label, active, onSelect, compact, caption }: BarItemProps) {
  const state = active ? "active" : "default";
  const look = compact ? `${COMPACT_BASE} ${COMPACT_STATE[state]}` : `${BASE} ${STATE[state]}`;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      aria-label={compact ? label : undefined}
      tabIndex={active ? 0 : -1}
      onClick={onSelect}
      className={look}
    >
      <Icon
        size={compact ? 16 : 15}
        aria-hidden="true"
        className={active ? "text-nav-active-icon" : "text-text-muted"}
      />
      {compact ? caption : label}
    </button>
  );
}
