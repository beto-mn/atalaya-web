import { describe, expect, it, vi } from "vitest";

import { prefersReducedMotion, shouldUseWebGlass, supportsWebGL2 } from "./capabilities";

const context = (loseContext?: () => void) => ({
  getExtension: () => (loseContext ? ({ loseContext } as WEBGL_lose_context) : null),
});
const withWebGL2 = () => ({ getContext: () => context() });
const withoutWebGL2 = () => ({ getContext: () => null });
const reduced = () => ({ matches: true });
const notReduced = () => ({ matches: false });

describe("supportsWebGL2", () => {
  it("is true when the canvas gives a webgl2 context", () => {
    const getContext = vi.fn(() => context());

    expect(supportsWebGL2(() => ({ getContext }))).toBe(true);
    expect(getContext).toHaveBeenCalledWith("webgl2");
  });

  it("gives the context back after the test", () => {
    const loseContext = vi.fn();

    expect(supportsWebGL2(() => ({ getContext: () => context(loseContext) }))).toBe(true);
    expect(loseContext).toHaveBeenCalledOnce();
  });

  it("is still true when the context has no lose-context extension", () => {
    expect(supportsWebGL2(() => ({ getContext: () => context() }))).toBe(true);
  });

  it("is false when the canvas gives no context", () => {
    expect(supportsWebGL2(withoutWebGL2)).toBe(false);
  });

  it("is false when asking for the context throws", () => {
    expect(
      supportsWebGL2(() => ({
        getContext: () => {
          throw new Error("blocked");
        },
      })),
    ).toBe(false);
  });
});

describe("prefersReducedMotion", () => {
  it("follows the media query", () => {
    const matchMedia = vi.fn(reduced);

    expect(prefersReducedMotion(matchMedia)).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
    expect(prefersReducedMotion(notReduced)).toBe(false);
  });

  it("is false when the browser has no matchMedia, as in jsdom", () => {
    expect(prefersReducedMotion()).toBe(false);
  });
});

describe("shouldUseWebGlass", () => {
  it("is true with WebGL2 and full motion", () => {
    expect(shouldUseWebGlass(withWebGL2, notReduced)).toBe(true);
  });

  it("is false without WebGL2", () => {
    expect(shouldUseWebGlass(withoutWebGL2, notReduced)).toBe(false);
  });

  it("is false with reduced motion, even with WebGL2", () => {
    expect(shouldUseWebGlass(withWebGL2, reduced)).toBe(false);
  });
});
