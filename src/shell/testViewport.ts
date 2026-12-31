import { vi } from "vitest";

const REM = 16;

interface Viewport {
  width: number;
  // Answers `(prefers-reduced-motion: reduce)`. Off by default.
  reducedMotion?: boolean;
}

// `matchMedia` for a viewport of `width` px: it answers the `(width < Nrem)` queries by it (1 rem
// = 16 px) and the request for reduced motion by `reducedMotion`, and keeps the listeners so a
// test can change the width. Returns the function that resizes the viewport.
export function stubViewport({ width, reducedMotion = false }: Viewport) {
  const listeners = new Set<() => void>();
  let current = width;
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      if (query.includes("prefers-reduced-motion")) {
        return reducedMotion;
      }
      const below = /width\s*<\s*(\d+(?:\.\d+)?)rem/.exec(query)?.[1];
      return below !== undefined && current < Number(below) * REM;
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }));
  return (next: number) => {
    current = next;
    listeners.forEach((listener) => {
      listener();
    });
  };
}
