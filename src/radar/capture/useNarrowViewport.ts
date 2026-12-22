import { useCallback, useState, useSyncExternalStore } from "react";

// The form is a sheet below 768 px and a dialog from there up.
const NARROW_QUERY = "(max-width: 767px)";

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
