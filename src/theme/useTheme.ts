import { useCallback, useEffect, useState } from "react";

export type Theme = "dark" | "light";

// The only thing stored in the browser, and only its name.
export const THEME_STORAGE_KEY = "atalaya-theme";

function isTheme(value: string | null): value is Theme {
  return value === "dark" || value === "light";
}

// Blocked storage (privacy modes, blocked cookies) throws a DOMException, such as `SecurityError`,
// on any access. The theme is only a preference, so the page goes on without remembering it: a
// read gives `fallback` (no saved theme) and a write is skipped. Any other error is not about
// storage and is not hidden.
function tolerateBlockedStorage<Result>(action: () => Result, fallback: Result): Result {
  try {
    return action();
  } catch (error) {
    if (error instanceof DOMException) {
      return fallback;
    }
    throw error;
  }
}

// The saved choice, or the system's when there is none or it is not a theme. Dark is the default
// of the tokens, so a system with no preference gets dark.
export function initialTheme(): Theme {
  const stored = tolerateBlockedStorage(() => window.localStorage.getItem(THEME_STORAGE_KEY), null);
  if (isTheme(stored)) {
    return stored;
  }
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

// `data-mode` switches the tokens. `data-theme` is what the glass engine watches on <html> to read
// its colors again, so both change together.
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.mode = theme;
  document.documentElement.dataset.theme = theme;
}

export function useTheme() {
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const choose = useCallback((next: Theme) => {
    tolerateBlockedStorage(() => {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    }, undefined);
    setTheme(next);
  }, []);

  return { theme, setTheme: choose };
}
