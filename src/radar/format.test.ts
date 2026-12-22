import { describe, expect, it } from "vitest";

import { NOW, MANUAL, TREND, VIDEO } from "./fixtures";
import {
  describeOutlier,
  formatCount,
  formatDuration,
  formatMoment,
  itemMeta,
  sourceLine,
} from "./format";

describe("sourceLine", () => {
  it("joins the platform and the market", () => {
    expect(sourceLine("youtube", "us")).toBe("YouTube · EE. UU.");
    expect(sourceLine("web", "cn")).toBe("Web · China");
    expect(sourceLine("google_trends", "mx")).toBe("Google Trends · México");
  });

  it("is only the platform when there is no market", () => {
    expect(sourceLine("instagram", null)).toBe("Instagram");
    expect(sourceLine("creative_center", null)).toBe("Creative Center");
  });
});

describe("formatCount", () => {
  it.each([
    [0, "0"],
    [412, "412"],
    [3100, "3.1 K"],
    [48_200, "48.2 K"],
    [99_950, "100 K"],
    [120_000, "120 K"],
    [1_500_000, "1.5 M"],
    [999_600, "1.0 M"],
  ])("writes %d as %s", (value, text) => {
    expect(formatCount(value)).toBe(text);
  });

  it("writes a dash for a count that core does not have", () => {
    expect(formatCount(null)).toBe("—");
  });
});

describe("formatDuration", () => {
  it.each([
    [42, "0:42"],
    [768, "12:48"],
    [3723, "1:02:03"],
  ])("writes %d s as %s", (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });
});

describe("formatMoment", () => {
  it("writes the time for today and the date for another day", () => {
    expect(formatMoment(new Date(2026, 11, 21, 7, 2).toISOString(), NOW)).toBe("hoy 07:02");
    expect(formatMoment(new Date(2026, 11, 14, 12, 0).toISOString(), NOW)).toBe("14 dic");
    expect(formatMoment(new Date(2026, 0, 3, 8, 0).toISOString(), NOW)).toBe("3 ene");
  });

  it("does not take the same day of another month or year for today", () => {
    expect(formatMoment(new Date(2026, 10, 21, 7, 2).toISOString(), NOW)).toBe("21 nov");
    expect(formatMoment(new Date(2025, 11, 21, 7, 2).toISOString(), NOW)).toBe("21 dic");
  });
});

describe("itemMeta", () => {
  it("lists format, duration, publication and read time", () => {
    expect(itemMeta(VIDEO, NOW)).toBe("Video largo · 12:48 · publicado 14 dic · leído hoy 07:02");
  });

  it("says captured when the item was not read from the source", () => {
    expect(itemMeta(TREND, NOW)).toBe("Tendencia · publicado 12 dic · capturado hoy 07:02");
  });

  it("leaves out what a manual capture does not have", () => {
    expect(itemMeta(MANUAL, NOW)).toBe("capturado 15 dic");
  });

  it("leaves out the duration alone, or the format alone", () => {
    expect(itemMeta({ ...VIDEO, duration_s: null }, NOW)).toBe(
      "Video largo · publicado 14 dic · leído hoy 07:02",
    );
    expect(itemMeta({ ...VIDEO, format: null }, NOW)).toBe(
      "12:48 · publicado 14 dic · leído hoy 07:02",
    );
  });

  it.each([
    ["long_video", "Video largo"],
    ["short", "Short"],
    ["article", "Artículo"],
    ["podcast", "Podcast"],
    ["post", "Publicación"],
    ["carousel", "Carrusel"],
    ["trend", "Tendencia"],
  ] as const)("names the format %s as %s", (format, name) => {
    expect(itemMeta({ ...MANUAL, format }, NOW)).toBe(`${name} · capturado 15 dic`);
  });
});

describe("describeOutlier", () => {
  it("is a hit from 3.0 up", () => {
    expect(describeOutlier(4.4)).toEqual({ kind: "hit", value: "4.4×", caption: "pegó" });
    expect(describeOutlier(3)).toEqual({ kind: "hit", value: "3.0×", caption: "pegó" });
  });

  it("is normal below 3.0", () => {
    expect(describeOutlier(0.8)).toEqual({
      kind: "normal",
      value: "0.8×",
      caption: "vs. su cuenta",
    });
    expect(describeOutlier(2.96).kind).toBe("normal");
  });

  it("has no data when core sends null", () => {
    expect(describeOutlier(null)).toEqual({ kind: "none", value: "—", caption: "sin datos" });
  });
});
