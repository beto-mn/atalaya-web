import { useCallback, useState, useSyncExternalStore } from "react";

// The mobile shell is below 768 px (48 rem): the tab bar, the mobile header, the compact bar and
// the bottom sheets. It is the same limit as Tailwind's `max-md`, which does the styling.
const NARROW_QUERY = "(width < 48rem)";

export type ViewportQuery = (
  query: string,
) => Pick<MediaQueryList, "matches" | "addEventListener" | "removeEventListener">;

function browserViewportQuery(): ViewportQuery | undefined {
  // jsdom and old browsers have no `matchMedia`, although the DOM types say they do.
  return "matchMedia" in window ? (query) => window.matchMedia(query) : undefined;
}

// Whether the viewport is narrower than 768 px, and it follows when it changes. The browser API
// can be given, so a test can run each width; without `matchMedia` the viewport is not narrow.
export function useNarrowViewport(matchMedia?: ViewportQuery): boolean {
  const [list] = useState(() => (matchMedia ?? browserViewportQuery())?.(NARROW_QUERY));
  const subscribe = useCallback(
    (onChange: () => void) => {
      list?.addEventListener("change", onChange);
      return () => {
        list?.removeEventListener("change", onChange);
      };
    },
    [list],
  );
  return useSyncExternalStore(subscribe, () => list?.matches ?? false);
}
