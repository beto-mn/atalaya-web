// Geometry of the sidebar's active tab and LED, in pixels. The numbers come from the design:
// panel margin 16, panel padding 24, brand row 28, gap 28; items 44 tall with a gap of 8.
export const ITEM_HEIGHT = 44;
const ITEM_GAP = 8;
const FIRST_ITEM_TOP = 96;

const CAP_RADIUS = ITEM_HEIGHT / 2;
const FILLET_RADIUS = 14;
// The tab reaches 4 px past the panel edge so it covers the panel border.
const TAB_BLEED = 4;
const TAB_HEIGHT = ITEM_HEIGHT + 2 * FILLET_RADIUS;
// The LED is a 1.4 px line, drawn 1.7 px inside its box so the stroke is never clipped.
export const LED_STROKE = 1.4;
const LED_INSET = 1.7;
const LED_HEIGHT = 404;
// The line starts 1 px into its box and runs 30 px straight before the first fillet.
const LED_START = 1;
const FILLET_START = LED_START + 30;
const ENTRY_LENGTH = 30;

export interface SidebarShape {
  // Left edge of the tab, and the x of the panel's right edge inside the tab (tab coordinates).
  tabLeft: number;
  edge: number;
}

export const OPEN_SHAPE: SidebarShape = { tabLeft: 28, edge: 220 };
export const CLOSED_SHAPE: SidebarShape = { tabLeft: 30, edge: 58 };

const round = (value: number) => Number(value.toFixed(2));

// One SVG path command: its letter and its numbers.
const cmd = (letter: string, ...values: number[]) => letter + values.join(" ");

const fillet = (to: [number, number], clockwise: boolean) =>
  cmd("A", FILLET_RADIUS, FILLET_RADIUS, 0, 0, clockwise ? 1 : 0, ...to);

export function itemTop(index: number): number {
  return FIRST_ITEM_TOP + index * (ITEM_HEIGHT + ITEM_GAP);
}

export function tabBox(shape: SidebarShape, index: number) {
  return {
    left: shape.tabLeft,
    top: itemTop(index) - FILLET_RADIUS,
    width: shape.edge + TAB_BLEED,
    height: TAB_HEIGHT,
  };
}

// A pill for the item that joins the panel edge through two concave fillets.
export function tabPath({ edge }: SidebarShape): string {
  const straight = edge - FILLET_RADIUS;
  return [
    cmd("M", edge + TAB_BLEED, 0),
    cmd("h", -TAB_BLEED),
    fillet([straight, FILLET_RADIUS], true),
    cmd("H", CAP_RADIUS),
    cmd("A", CAP_RADIUS, CAP_RADIUS, 0, 0, 0, CAP_RADIUS, FILLET_RADIUS + ITEM_HEIGHT),
    cmd("H", straight),
    fillet([edge, TAB_HEIGHT], true),
    cmd("h", TAB_BLEED),
    "z",
  ].join("");
}

export function ledBox(shape: SidebarShape, index: number) {
  const tab = tabBox(shape, index);
  return {
    left: round(tab.left - LED_INSET),
    top: tab.top - FILLET_START,
    width: round(shape.edge + 2 * LED_INSET),
    height: LED_HEIGHT,
  };
}

// The y of the pill's top and bottom inside the LED box.
const PILL_TOP = FILLET_START + FILLET_RADIUS;
const PILL_BOTTOM = PILL_TOP + ITEM_HEIGHT;

// The panel edge, down along the tab outline and on to the bottom of the panel.
export function ledPath({ edge }: SidebarShape): string {
  const right = round(edge + LED_INSET);
  const straight = round(edge - FILLET_RADIUS + LED_INSET);
  const cap = round(CAP_RADIUS + LED_INSET);
  return [
    cmd("M", right, LED_START),
    cmd("V", FILLET_START),
    fillet([straight, PILL_TOP], true),
    cmd("H", cap),
    cmd("A", CAP_RADIUS, CAP_RADIUS, 0, 0, 0, cap, PILL_BOTTOM),
    cmd("H", straight),
    fillet([right, PILL_BOTTOM + FILLET_RADIUS], true),
    cmd("V", LED_HEIGHT - 1),
  ].join("");
}

export type Entry = "above" | "below";

// The light of the change entering the new tab: its fillet on the side it comes from.
export function entryPath({ edge }: SidebarShape, from: Entry): string {
  const right = round(edge + LED_INSET);
  const straight = round(edge - FILLET_RADIUS + LED_INSET);
  const run = Math.min(ENTRY_LENGTH, edge - FILLET_RADIUS - CAP_RADIUS);
  if (from === "above") {
    return [
      cmd("M", right, FILLET_START - ENTRY_LENGTH / 2),
      cmd("V", FILLET_START),
      fillet([straight, PILL_TOP], true),
      cmd("h", -run),
    ].join("");
  }
  const bottom = PILL_BOTTOM + FILLET_RADIUS;
  return [
    cmd("M", right, bottom + ENTRY_LENGTH / 2),
    cmd("V", bottom),
    fillet([straight, PILL_BOTTOM], false),
    cmd("h", -run),
  ].join("");
}

// The light that runs down the panel edge between two items, centre to centre.
export function travelSpan(from: number, to: number) {
  const a = itemTop(from) + CAP_RADIUS;
  const b = itemTop(to) + CAP_RADIUS;
  return { top: Math.min(a, b), height: Math.abs(a - b) };
}
