import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PlatformMark } from "./PlatformMark";
import type { Platform } from "./types";

const BRANDED = [
  ["youtube", "YouTube", "youtube"],
  ["instagram", "Instagram", "instagram"],
  ["tiktok", "TikTok", "tiktok"],
  ["x", "X", "x"],
  ["linkedin", "LinkedIn", "linkedin"],
  ["web", "Web", "web"],
  ["google_trends", "Google Trends", "trends"],
] as const satisfies readonly (readonly [Platform, string, string])[];

describe("PlatformMark", () => {
  it.each(BRANDED)("draws %s with its own color and glow tokens", (platform, name, token) => {
    render(<PlatformMark platform={platform} />);

    const mark = screen.getByRole("img", { name });
    expect(mark).toHaveAttribute("data-platform", platform);
    expect(mark.style.getPropertyValue("--mark")).toBe(`var(--platform-${token})`);
    expect(mark.style.getPropertyValue("--mark-glow")).toBe(`var(--platform-${token}-glow)`);
    expect(mark).toHaveClass("size-6", "rounded-full", "fade-outline");
    expect(mark.querySelector("svg")).toBeInTheDocument();
  });

  it("draws the brand logos as 14 px outlines, except the 13 px ones of TikTok and X", () => {
    const sizes = Object.fromEntries(
      BRANDED.map(([platform, name]) => {
        const { unmount } = render(<PlatformMark platform={platform} />);
        const svg = screen.getByRole("img", { name }).querySelector("svg");
        const size = svg?.getAttribute("width");
        unmount();
        return [platform, size];
      }),
    );

    expect(sizes).toEqual({
      youtube: "14",
      instagram: "14",
      tiktok: "13",
      x: "13",
      linkedin: "14",
      web: "14",
      google_trends: "14",
    });
  });

  it("draws creative_center as a neutral disc with the palette icon", () => {
    render(<PlatformMark platform="creative_center" />);

    const mark = screen.getByRole("img", { name: "Creative Center" });
    expect(mark).toHaveClass("size-6", "rounded-full", "fade-outline", "text-text-muted");
    expect(mark.className).toContain("--fade-outline-fill:var(--surface-2)");
    expect(mark.className).toContain("--fade-outline-color:var(--text-muted)");
    expect(mark.style.getPropertyValue("--mark")).toBe("");
    expect(mark.querySelector("svg")).toHaveClass("lucide-palette");
  });
});
