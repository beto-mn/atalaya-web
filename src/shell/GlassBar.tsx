import { useState, type KeyboardEvent, type ReactNode } from "react";

import { GlassCard } from "@/components/liquid-glass/glass-card";
import type { GlassOptics } from "@/components/liquid-glass/glass-layer";

import { shouldUseWebGlass } from "./capabilities";

interface GlassBarProps {
  label: string;
  children: ReactNode;
  // A button of the bar that is not one of its tabs: it goes after them, apart by a divider.
  action?: ReactNode;
  // The bar of a narrow screen: the whole width, the tabs share it and the action sits right
  // after them, with no divider.
  compact?: boolean;
  // Forces the WebGL glass (`true`) or the CSS look (`false`). By default it follows the
  // browser: WebGL2 present and no request for reduced motion.
  glass?: boolean;
}

const SURFACE = "flex h-13 items-center gap-1 rounded-full px-2";
const COMPACT_SURFACE = "flex h-13 w-full items-center gap-0.5 rounded-full p-[5px]";
// The CSS look, permanent without WebGL2: the fill and a 3 px frost (6 px in the compact bar) on
// the host itself.
const CSS_GLASS = "relative isolate bg-glass-fill backdrop-blur-[3px]";
const COMPACT_CSS_GLASS = "relative isolate bg-glass-fill backdrop-blur-[6px]";
// The WebGL glass takes the host's fill, border, shadow and backdrop-filter away once it draws
// (`GLASS_CSS`, `!important`), so the design's edge and shadow are children (see `GlassEdge`),
// and the host has no border of its own: the card's fallback look would draw a white one.
const WEBGL_GLASS = "border-0!";

// Clear glass with the design's fill: `glass-fill` is transparent in dark mode and white at
// 12 % (#FFFFFF1F) in light mode. The glass picks light or dark from the parent's background,
// which follows `data-mode`: `tint` applies on a light page and `optics.dark.tint` on a dark one.
// The card's own rim lines (white inside, black outside) are off: the edge is `glass-edge`.
// Saturation stays at 1: the design does not boost what shows through the glass.
// Inferred: the design's refraction (60) and depth (16) have no unit in the glass's options, so
// its defaults stay; they are checked by eye.
const GLASS_TINT = 0.12;
const GLASS_BLUR = 3;
const COMPACT_GLASS_BLUR = 6;
const GLASS_OPTICS: GlassOptics = {
  borderAlpha: 0,
  outlineAlpha: 0,
  saturation: 1,
  dark: { tint: 0 },
};

// The design's shadow (0/18/36 `glass-shadow`), under the bar, and its edge: a 1 px
// `glass-edge` border with the inner `highlight` (0/1). Children of the bar, so the glass
// does not remove them. The shadow sits at z -2, like the card's own, because an outer
// shadow never paints inside its own box.
export function GlassEdge() {
  return (
    <>
      <span
        aria-hidden="true"
        data-part="shadow"
        className="pointer-events-none absolute inset-0 -z-2 rounded-[inherit] shadow-glass"
      />
      <span
        aria-hidden="true"
        data-part="edge"
        className="pointer-events-none absolute inset-0 rounded-[inherit] border border-glass-edge shadow-[inset_0_1px_0_var(--highlight)]"
      />
    </>
  );
}

const MOVES: Record<string, (index: number, last: number) => number> = {
  ArrowRight: (index, last) => (index === last ? 0 : index + 1),
  ArrowLeft: (index, last) => (index === 0 ? last : index - 1),
  Home: () => 0,
  End: (_index, last) => last,
};

// Roving focus for the tabs inside the bar: arrows, Home and End move the focus;
// Enter and Space select, like any button.
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const move = MOVES[event.key];
  if (!move) {
    return;
  }
  const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];
  const current = tabs.indexOf(document.activeElement as HTMLElement);
  if (current === -1) {
    return;
  }
  event.preventDefault();
  tabs[move(current, tabs.length - 1)]?.focus();
}

export function GlassBar({ label, children, action, compact = false, glass }: GlassBarProps) {
  const [detected] = useState(() => glass === undefined && shouldUseWebGlass());
  // The tab list is its own element, so the action is not one of the tabs.
  const content = (
    <>
      <GlassEdge />
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={moveFocus}
        className={compact ? "flex min-w-0 flex-1 items-center gap-0.5" : "flex items-center gap-1"}
      >
        {children}
      </div>
      {action !== undefined &&
        (compact ? (
          action
        ) : (
          <>
            <span
              aria-hidden="true"
              data-part="divider"
              className="mx-1 h-6 w-px bg-border-strong"
            />
            {action}
          </>
        ))}
    </>
  );

  if (glass ?? detected) {
    return (
      <GlassCard
        material="clear"
        tint={GLASS_TINT}
        blur={compact ? COMPACT_GLASS_BLUR : GLASS_BLUR}
        optics={GLASS_OPTICS}
        className={`${compact ? COMPACT_SURFACE : SURFACE} ${WEBGL_GLASS}`}
      >
        {content}
      </GlassCard>
    );
  }
  return (
    <div
      className={`${compact ? COMPACT_SURFACE : SURFACE} ${compact ? COMPACT_CSS_GLASS : CSS_GLASS}`}
    >
      {content}
    </div>
  );
}
