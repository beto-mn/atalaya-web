import { TOUCH_AREA_28 } from "./touchArea";

// The look of the design's Chip: 28 px high, off or on. On, it wears the outline in `signal` that
// fades out at both ends. The padding at the sides is left to each chip.
export function chipLook(active: boolean): string {
  return `flex h-7 items-center rounded-full font-sans text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-signal ${TOUCH_AREA_28} ${
    active
      ? "fade-outline text-text shadow-ambient-signal [--fade-outline-color:var(--signal)]"
      : "border border-border bg-surface-hover text-text-muted"
  }`;
}
