import { describe, expect, it } from "vitest";

import {
  BAR_WIDTH,
  LED_STROKE,
  SLOT_COUNT,
  SLOT_WIDTH,
  entryPath,
  ledPath,
  slotLeft,
  tabPath,
  travelBox,
} from "./tabBarGeometry";

// The numbers of the design, for a bar of 358 x 64 with five slots and a padding of 12.
describe("tabBarGeometry", () => {
  describe("the slots", () => {
    it("are five of 66.8 px between a padding of 12", () => {
      expect(SLOT_COUNT).toBe(5);
      expect(SLOT_WIDTH).toBeCloseTo(66.8);
      expect([0, 1, 2, 3, 4].map(slotLeft)).toEqual([12, 78.8, 145.6, 212.4, 279.2]);
      expect(slotLeft(4) + SLOT_WIDTH + 12).toBeCloseTo(BAR_WIDTH);
    });
  });

  describe("the tab", () => {
    it("of the middle slot rises to y = 6 with a flare of 12, arcs of 26 and a flat top of 6.8", () => {
      expect(tabPath(2)).toBe(
        "M137.6 64q12 0 12 -12V32A26 26 0 0 1 175.6 6H182.4A26 26 0 0 1 208.4 32V52q0 12 12 12z",
      );
    });

    it("of an inner slot is the same shape moved by one slot", () => {
      expect(tabPath(1)).toBe(
        "M70.8 64q12 0 12 -12V32A26 26 0 0 1 108.8 6H115.6A26 26 0 0 1 141.6 32V52q0 12 12 12z",
      );
    });

    it("of the first slot reaches the left end of the bar, 6 px from its edge at the top", () => {
      expect(tabPath(0)).toBe(
        "M0 64V32H6A26 26 0 0 1 32 6H48.8A26 26 0 0 1 74.8 32V52q0 12 12 12z",
      );
    });

    it("of the last slot is the mirror image of the first", () => {
      expect(tabPath(4)).toBe(
        "M271.2 64q12 0 12 -12V32A26 26 0 0 1 309.2 6H326A26 26 0 0 1 352 32H358V64z",
      );
    });
  });

  describe("the LED", () => {
    it("of the middle tab runs 34 px along the bottom edge on each side of the flares", () => {
      const path = ledPath(2);

      expect(path.startsWith("M103.6 62H137.4q11.5 0 11.5 -11.5V32")).toBe(true);
      expect(path.endsWith("V50.5q0 11.5 11.5 11.5H254.4")).toBe(true);
      // The top follows the tab 0.7 px outside it.
      expect(path).toContain("A26.7 26.7 0 0 1 175.6 5.3H182.4A26.7 26.7 0 0 1 209.1 32");
    });

    it("of the first tab starts on the left end and runs the bottom edge up the right corner", () => {
      const path = ledPath(0);

      expect(path.startsWith("M5.3 46.5V32A26.7 26.7 0 0 1 32 5.3")).toBe(true);
      expect(path.endsWith("H326A30 30 0 0 0 354.28 22")).toBe(true);
    });

    it("of the last tab is the mirror image of the first one's ends", () => {
      const path = ledPath(4);

      expect(path.startsWith("M3.72 22A30 30 0 0 0 32 62H271")).toBe(true);
      expect(path.endsWith("A26.7 26.7 0 0 1 352.7 32V46.5")).toBe(true);
      expect(3.72 + 354.28).toBeCloseTo(BAR_WIDTH);
      expect(5.3 + 352.7).toBeCloseTo(BAR_WIDTH);
    });

    it("is a line of 1.4 px", () => {
      expect(LED_STROKE).toBe(1.4);
    });
  });

  describe("the light of the change", () => {
    it("runs 44 px along the bottom edge from the tab it leaves, toward the one it reaches", () => {
      // Inicio to Radar: 1.6 px from the flare of Inicio, to the left.
      expect(travelBox(2, 0)).toEqual({ x: 92, y: 61.3, width: 44, height: 1.4 });
      // Radar to Inicio: to the right of the flare of Radar.
      expect(travelBox(0, 2)).toEqual({ x: 88.4, y: 61.3, width: 44, height: 1.4 });
      expect(travelBox(4, 2).x).toBe(225.6);
    });

    it("then climbs the side of the new tab that it reaches first", () => {
      // From the right into Radar: 31 px of bottom edge, a curve of 11.5 and up to y = 30.
      expect(entryPath(0, "right")).toBe("M118 62H87q-11.5 0 -11.5 -11.5V30");
      expect(entryPath(4, "left")).toBe("M240 62H271q11.5 0 11.5 -11.5V30");
    });
  });
});
