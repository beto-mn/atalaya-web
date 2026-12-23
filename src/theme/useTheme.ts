import { useCallback, useEffect, useState } from "react";

export type Theme = "dark" | "light";

// The only thing stored in the browser, and only its name.
export const THEME_STORAGE_KEY = "atalaya-theme";

function isTheme(value: string | null): value is Theme {
  return value === "dark" || value === "light";
}

// The saved choice, or the system's when there is none or it is not a theme. Dark is the default
// of the tokens, so a system with no preference gets dark.
export function initialTheme(): Theme {
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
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
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    setTheme(next);
  }, []);

  return { theme, setTheme: choose };
}
