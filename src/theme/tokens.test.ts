import { afterEach, beforeAll, describe, expect, it } from "vitest";

import tokens from "./tokens.css?raw";
import index from "../index.css?raw";

const root = document.documentElement;
// jsdom lowercases hex colors; the file keeps the design's uppercase.
const read = (element: Element, name: string) =>
  getComputedStyle(element).getPropertyValue(`--${name}`).trim().toUpperCase();
const value = (name: string) => read(root, name);

describe("theme tokens", () => {
  beforeAll(() => {
    const style = document.createElement("style");
    style.textContent = tokens;
    document.head.append(style);
  });

  afterEach(() => {
    root.removeAttribute("data-mode");
  });

  it("uses the dark values by default", () => {
    expect(value("bg")).toBe("#0B0B0D");
    expect(value("surface")).toBe("#1B1B1E");
    expect(value("text")).toBe("#EDEDEF");
    expect(value("signal")).toBe("#00F0FF");
    expect(value("signal-transparent")).toBe("#00F0FF00");
    expect(value("action")).toBe("#BC6CFF");
    expect(value("nav-active-icon")).toBe("#BC6CFF");
    expect(value("glass-fill")).toBe("#FFFFFF00");
    expect(value("platform-youtube")).toBe("#FF3B3B");
  });

  it("switches every value to the light ones with data-mode=light", () => {
    root.dataset.mode = "light";

    expect(value("bg")).toBe("#F6F6F5");
    expect(value("surface")).toBe("#FFFFFF");
    expect(value("text")).toBe("#18181B");
    expect(value("signal")).toBe("#007A82");
    expect(value("signal-transparent")).toBe("#007A8200");
    expect(value("nav-active-icon")).toBe("#9D4EDD");
    expect(value("glass-fill")).toBe("#FFFFFF1F");
    expect(value("ambient-signal")).toBe("#00C2CC1F");
    expect(value("platform-youtube")).toBe("#D90000");
  });

  it("goes back to the dark values when the mode is removed", () => {
    root.dataset.mode = "light";
    root.removeAttribute("data-mode");

    expect(value("nav-active-icon")).toBe("#BC6CFF");
  });

  it("changes a subtree only when data-mode is set on it", () => {
    const panel = document.createElement("div");
    panel.dataset.mode = "light";
    document.body.append(panel);

    expect(read(panel, "nav-active-icon")).toBe("#9D4EDD");
    expect(value("nav-active-icon")).toBe("#BC6CFF");
    panel.remove();
  });

  it("gives every color token a Tailwind utility color, and the font and radius scales", () => {
    const names = [...tokens.matchAll(/^\s*--([a-z0-9-]+):/gm)].map((match) => match[1]);
    const unique = [...new Set(names)];

    expect(unique.length).toBeGreaterThan(40);
    for (const name of unique) {
      expect(index).toContain(`--color-${String(name)}: var(--${String(name)});`);
    }
    for (const font of ["sans", "mono", "display"]) {
      expect(index).toContain(`--font-${font}:`);
    }
    for (const radius of ["sm: 6px", "md: 8px", "lg: 10px", "xl: 14px", "full: 999px"]) {
      expect(index).toContain(`--radius-${radius}`);
    }
  });
});
