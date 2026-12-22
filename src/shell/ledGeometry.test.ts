import { describe, expect, it } from "vitest";

import {
  CLOSED_SHAPE,
  OPEN_SHAPE,
  entryPath,
  itemTop,
  ledBox,
  ledPath,
  tabBox,
  tabPath,
  travelSpan,
} from "./ledGeometry";

// The expected numbers are the ones in the design export of the sidebar.
describe("ledGeometry", () => {
  it("places the items 44 tall with a gap of 8, from y = 96", () => {
    expect(itemTop(0)).toBe(96);
    expect(itemTop(1)).toBe(148);
    expect(itemTop(5)).toBe(356);
  });

  it("puts the open tab 14 px above its item, 224 wide and 72 tall", () => {
    expect(tabBox(OPEN_SHAPE, 1)).toEqual({ left: 28, top: 134, width: 224, height: 72 });
    expect(tabBox(OPEN_SHAPE, 0).top).toBe(82);
  });

  it("puts the closed tab at 30 and 62 wide", () => {
    expect(tabBox(CLOSED_SHAPE, 1)).toEqual({ left: 30, top: 134, width: 62, height: 72 });
  });

  it("puts the LED box 45 px above its item, 404 tall", () => {
    expect(ledBox(OPEN_SHAPE, 1)).toEqual({ left: 26.3, top: 103, width: 223.4, height: 404 });
    expect(ledBox(OPEN_SHAPE, 0).top).toBe(51);
    expect(ledBox(CLOSED_SHAPE, 1)).toEqual({ left: 28.3, top: 103, width: 61.4, height: 404 });
  });

  it("draws the tab as a pill that bleeds 4 px over the panel edge", () => {
    expect(tabPath(OPEN_SHAPE)).toBe(
      "M224 0h-4A14 14 0 0 1 206 14H22A22 22 0 0 0 22 58H206A14 14 0 0 1 220 72h4z",
    );
    expect(tabPath(CLOSED_SHAPE)).toBe(
      "M62 0h-4A14 14 0 0 1 44 14H22A22 22 0 0 0 22 58H44A14 14 0 0 1 58 72h4z",
    );
  });

  it("draws the LED down the panel edge and around the tab", () => {
    expect(ledPath(OPEN_SHAPE)).toBe(
      "M221.7 1V31A14 14 0 0 1 207.7 45H23.7A22 22 0 0 0 23.7 89H207.7A14 14 0 0 1 221.7 103V403",
    );
  });

  it("draws the light entering by the fillet on the side it comes from", () => {
    expect(entryPath(OPEN_SHAPE, "above")).toBe("M221.7 16V31A14 14 0 0 1 207.7 45h-30");
    expect(entryPath(OPEN_SHAPE, "below")).toBe("M221.7 118V103A14 14 0 0 0 207.7 89h-30");
    // The closed pill has only 22 px of straight line before its cap.
    expect(entryPath(CLOSED_SHAPE, "above")).toBe("M59.7 16V31A14 14 0 0 1 45.7 45h-22");
  });

  it("runs the traveling light from one item's centre to the other's", () => {
    expect(travelSpan(0, 1)).toEqual({ top: 118, height: 52 });
    expect(travelSpan(3, 1)).toEqual({ top: 170, height: 104 });
  });
});
