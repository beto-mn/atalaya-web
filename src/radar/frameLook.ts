import type { ItemState } from "./types";

const FRAME_LOOK: Record<ItemState, string> = {
  unreviewed: "border-border",
  idea: "border-action",
  discarded: "border-border opacity-60",
};

// The outline of 1.5 px in `signal` (the width is set on the frame) with its two glows, the outer
// one and the inner one. It takes the place of the border of the state, so the two never compete.
const HIGHLIGHT_LOOK =
  "border-signal shadow-[0_0_14px_var(--signal-glow),inset_0_0_8px_var(--signal)]";

// The border of the frame of an item, by its state; the item a duplicate capture pointed to is
// outlined instead (a discarded one stays dimmed).
export function frameLook(state: ItemState, highlighted: boolean): string {
  return highlighted
    ? `border-[1.5px] ${HIGHLIGHT_LOOK} ${state === "discarded" ? "opacity-60" : ""}`
    : `border ${FRAME_LOOK[state]}`;
}
