// Geometry of the tab bar's active tab and LED, in pixels of the bar (358 x 64, corners of 32).
// The five slots sit side by side inside a padding of 12; the numbers come from the design.
export const BAR_WIDTH = 358;
export const BAR_HEIGHT = 64;
export const SLOT_COUNT = 5;
const BAR_PADDING = 12;
export const SLOT_WIDTH = (BAR_WIDTH - 2 * BAR_PADDING) / SLOT_COUNT;
const LAST_SLOT = SLOT_COUNT - 1;

// The active tab rises from the bottom edge to y = 6. Its body is the slot less 4 px on each
// side; below it flares 12 px out through a quarter curve to meet the bottom edge, and above it
// the corners are arcs of 26. The tabs at the ends reach 6 px from the end of the bar instead.
const TAB_TOP = 6;
const FLARE = 12;
const BODY_INSET = 4;
const TOP_RADIUS = 26;
const SHOULDER = TAB_TOP + TOP_RADIUS;
const END_BODY_INSET = 6;

// The LED is a line of 1.4 px that follows the tab's outline 0.7 px outside it and runs along the
// bottom edge (its centre 2 px above it) for 34 px past the flares. At the ends of the bar the
// bottom edge turns up the corner (radius 30) to y = 22.
export const LED_STROKE = 1.4;
const LED_OFFSET = 0.7;
const LED_BASELINE = 62;
const LED_FLARE = 11.5;
const LED_TAIL = 34;
const LED_SIDE_END = 30;
const LED_CORNER_RADIUS = 30;
const LED_CORNER_END_Y = 22;
const LED_END_START_Y = 46.5;

// The light that runs along the bottom edge while the LED changes tab: 44 px long, starting 1.6 px
// from the tab it leaves. Then it climbs the side of the new tab over 31 px of the bottom edge.
export const TRAVEL_LENGTH = 44;
const TRAVEL_GAP = 1.6;
const TRAVEL_Y = LED_BASELINE - LED_STROKE / 2;
const ENTRY_RUN = 31;

const round = (value: number) => Number(value.toFixed(2));
const cmd = (letter: string, ...values: number[]) => letter + values.map(round).join(" ");

export function slotLeft(index: number): number {
  return round(BAR_PADDING + index * SLOT_WIDTH);
}

// The x of the tab's body, the straight sides above the flares.
function body(index: number) {
  const left = slotLeft(index);
  return {
    left: index === 0 ? END_BODY_INSET : left + BODY_INSET,
    right: index === LAST_SLOT ? BAR_WIDTH - END_BODY_INSET : round(left + SLOT_WIDTH - BODY_INSET),
  };
}

// The part of the outline that is the same for every tab: the two top corners and the flat top.
function crown(left: number, right: number, offset: number): string {
  const radius = TOP_RADIUS + offset;
  const top = TAB_TOP - offset;
  return [
    cmd("A", radius, radius, 0, 0, 1, left + TOP_RADIUS, top),
    cmd("H", right - TOP_RADIUS),
    cmd("A", radius, radius, 0, 0, 1, right + offset, SHOULDER),
  ].join("");
}

// The tab, a shape of the page's background, from its bottom-left corner clockwise.
export function tabPath(index: number): string {
  const { left, right } = body(index);
  const first = index === 0;
  const last = index === LAST_SLOT;
  return [
    first ? cmd("M", 0, BAR_HEIGHT) + cmd("V", SHOULDER) + cmd("H", left) : "",
    first
      ? ""
      : cmd("M", left - FLARE, BAR_HEIGHT) + cmd("q", FLARE, 0, FLARE, -FLARE) + cmd("V", SHOULDER),
    crown(left, right, 0),
    last
      ? cmd("H", BAR_WIDTH) + cmd("V", BAR_HEIGHT)
      : cmd("V", BAR_HEIGHT - FLARE) + cmd("q", 0, FLARE, FLARE, FLARE),
    "z",
  ].join("");
}

// The x on the bottom edge where the corner of the bar starts to turn.
const CORNER_START = BAR_WIDTH - BAR_HEIGHT / 2;
const CORNER_END_X =
  CORNER_START + Math.sqrt(LED_CORNER_RADIUS ** 2 - (BAR_HEIGHT / 2 - LED_CORNER_END_Y) ** 2);

// The LED of the active tab: its outline from the bottom edge on one side to the bottom edge on
// the other. On the first and last tab it runs the whole bottom edge and up the far corner.
export function ledPath(index: number): string {
  const { left, right } = body(index);
  const first = index === 0;
  const last = index === LAST_SLOT;
  const sideLeft = left - LED_OFFSET;
  const flareStart = LED_BASELINE - LED_FLARE;
  let start: string;
  if (first) {
    start = cmd("M", sideLeft, LED_END_START_Y) + cmd("V", SHOULDER);
  } else {
    const entry = last
      ? cmd("M", BAR_WIDTH - CORNER_END_X, LED_CORNER_END_Y) +
        cmd("A", LED_CORNER_RADIUS, LED_CORNER_RADIUS, 0, 0, 0, BAR_HEIGHT / 2, LED_BASELINE)
      : cmd("M", left - FLARE - LED_TAIL, LED_BASELINE);
    start =
      entry +
      cmd("H", sideLeft - LED_FLARE) +
      cmd("q", LED_FLARE, 0, LED_FLARE, -LED_FLARE) +
      cmd("V", SHOULDER);
  }
  let end: string;
  if (last) {
    end = cmd("V", LED_END_START_Y);
  } else {
    const down = cmd("V", flareStart) + cmd("q", 0, LED_FLARE, LED_FLARE, LED_FLARE);
    end = first
      ? down +
        cmd("H", CORNER_START) +
        cmd("A", LED_CORNER_RADIUS, LED_CORNER_RADIUS, 0, 0, 0, CORNER_END_X, LED_CORNER_END_Y)
      : down + cmd("H", right + FLARE + LED_TAIL);
  }
  return start + crown(left, right, LED_OFFSET) + end;
}

export type EntrySide = "left" | "right";

// The light climbing the side of the new tab that it reaches first.
export function entryPath(index: number, side: EntrySide): string {
  const { left, right } = body(index);
  if (side === "right") {
    const x = right + LED_OFFSET + LED_FLARE;
    return (
      cmd("M", x + ENTRY_RUN, LED_BASELINE) +
      cmd("H", x) +
      cmd("q", -LED_FLARE, 0, -LED_FLARE, -LED_FLARE) +
      cmd("V", LED_SIDE_END)
    );
  }
  const x = left - LED_OFFSET - LED_FLARE;
  return (
    cmd("M", x - ENTRY_RUN, LED_BASELINE) +
    cmd("H", x) +
    cmd("q", LED_FLARE, 0, LED_FLARE, -LED_FLARE) +
    cmd("V", LED_SIDE_END)
  );
}

// The bar's rectangle of light that leaves `from` toward `to`, along the bottom edge.
export function travelBox(from: number, to: number) {
  const { left, right } = body(from);
  const x = to < from ? left - FLARE - TRAVEL_GAP - TRAVEL_LENGTH : right + FLARE + TRAVEL_GAP;
  return { x: round(x), y: round(TRAVEL_Y), width: TRAVEL_LENGTH, height: LED_STROKE };
}
