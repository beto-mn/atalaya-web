import { Moon, Sun } from "lucide-react";
import type { ComponentType } from "react";

import { useTheme, type Theme } from "../theme/useTheme";

const OPTIONS: { theme: Theme; label: string; Icon: ComponentType<{ size: number }> }[] = [
  { theme: "dark", label: "Tema oscuro", Icon: Moon },
  { theme: "light", label: "Tema claro", Icon: Sun },
];

// The active edge is an inset ring, so it takes no space and the two buttons keep the same size.
const BUTTON = "flex rounded-sm p-1.5 outline-none focus-visible:ring-2 focus-visible:ring-signal";
const ACTIVE = "bg-surface-2 text-text inset-ring inset-ring-border-strong";
const INACTIVE = "text-text-subtle";
// The buttons are 26 px and touch each other, so on a touch screen only their height grows: an
// invisible area of 44 px (9 px above and below), without changing how they look.
const TOUCH_AREA =
  "relative before:absolute before:inset-x-0 before:-inset-y-[9px] before:content-['']";

export function ThemeToggle({ touchArea = false }: { touchArea?: boolean }) {
  const { theme, setTheme } = useTheme();
  return (
    <div className="inline-flex gap-0.5 rounded-md border border-border bg-surface-hover p-[3px]">
      {OPTIONS.map(({ theme: option, label, Icon }) => (
        <button
          key={option}
          type="button"
          aria-label={label}
          aria-pressed={theme === option}
          onClick={() => {
            setTheme(option);
          }}
          className={`${BUTTON} ${theme === option ? ACTIVE : INACTIVE}${touchArea ? ` ${TOUCH_AREA}` : ""}`}
        >
          <Icon size={14} />
        </button>
      ))}
    </div>
  );
}
