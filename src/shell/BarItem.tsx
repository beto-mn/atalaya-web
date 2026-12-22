import type { LucideIcon } from "lucide-react";

interface BarItemProps {
  icon: LucideIcon;
  label: string;
  active: boolean;
  onSelect: () => void;
}

const BASE =
  "flex items-center gap-2 rounded-full px-3.5 py-2 font-sans text-md outline-none focus-visible:ring-2 focus-visible:ring-signal";

const STATE = {
  default: "text-text-muted font-normal",
  active:
    "fade-outline [--fade-outline-color:var(--signal)] shadow-ambient-signal text-text font-medium",
} as const;

export function BarItem({ icon: Icon, label, active, onSelect }: BarItemProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      onClick={onSelect}
      className={`${BASE} ${active ? STATE.active : STATE.default}`}
    >
      <Icon
        size={15}
        aria-hidden="true"
        className={active ? "text-nav-active-icon" : "text-text-muted"}
      />
      {label}
    </button>
  );
}
