import type { ReactNode } from "react";

import { chipLook } from "./chipLook";

interface FilterChipProps {
  active: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}

// A chip that is a toggle.
export function FilterChip({ active, onClick, className = "px-3", children }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`${chipLook(active)} ${className}`}
    >
      {children}
    </button>
  );
}
