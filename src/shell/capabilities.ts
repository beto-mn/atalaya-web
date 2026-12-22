// The part of a WebGL context the probe uses: to give the context back once it is tested.
export interface ProbeContext {
  getExtension: (name: "WEBGL_lose_context") => WEBGL_lose_context | null;
}
export type CanvasFactory = () => { getContext: (contextId: "webgl2") => ProbeContext | null };
export type MatchMedia = (query: string) => Pick<MediaQueryList, "matches">;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function browserMatchMedia(): MatchMedia | undefined {
  // jsdom and old browsers have no `matchMedia`, although the DOM types say they do.
  return "matchMedia" in window ? (query) => window.matchMedia(query) : undefined;
}

// Both checks take the browser API they probe, so a test can run each path without a GPU.
export function supportsWebGL2(
  createCanvas: CanvasFactory = () => document.createElement("canvas"),
): boolean {
  try {
    const context = createCanvas().getContext("webgl2");
    if (context === null) {
      return false;
    }
    // Browsers cap the live contexts per page: the probe must not keep one.
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    // A browser that refuses the context is a browser without WebGL2: the CSS look applies.
    return false;
  }
}

export function prefersReducedMotion(matchMedia = browserMatchMedia()): boolean {
  return matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false;
}

// The WebGL glass is used only when it can draw and the user did not ask for less motion.
export function shouldUseWebGlass(createCanvas?: CanvasFactory, matchMedia?: MatchMedia): boolean {
  return supportsWebGL2(createCanvas) && !prefersReducedMotion(matchMedia);
}
