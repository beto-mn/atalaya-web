import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { applyTheme, initialTheme } from "../theme/useTheme";
import { ThemeToggle } from "./ThemeToggle";

const root = document.documentElement;
const dark = () => screen.getByRole("button", { name: "Tema oscuro" });
const light = () => screen.getByRole("button", { name: "Tema claro" });

// The system's preference is given through the browser boundary (`matchMedia`).
function stubSystemTheme(scheme: "light" | "dark" | "none") {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === `(prefers-color-scheme: ${scheme})`,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

function storedEntries() {
  return Object.fromEntries(
    Array.from({ length: window.localStorage.length }, (_unused, index) => {
      const key = window.localStorage.key(index) ?? "";
      return [key, window.localStorage.getItem(key)];
    }),
  );
}

describe("ThemeToggle", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    root.removeAttribute("data-mode");
    root.removeAttribute("data-theme");
  });

  describe("the first value", () => {
    it("takes the light theme from a system that prefers light", () => {
      stubSystemTheme("light");

      render(<ThemeToggle />);

      expect(light()).toHaveAttribute("aria-pressed", "true");
      expect(dark()).toHaveAttribute("aria-pressed", "false");
      expect(root.dataset.mode).toBe("light");
    });

    it("takes the dark theme from a system that prefers dark", () => {
      stubSystemTheme("dark");

      render(<ThemeToggle />);

      expect(dark()).toHaveAttribute("aria-pressed", "true");
      expect(light()).toHaveAttribute("aria-pressed", "false");
      expect(root.dataset.mode).toBe("dark");
    });

    it("is dark when the system has no preference", () => {
      stubSystemTheme("none");

      expect(initialTheme()).toBe("dark");
    });

    it("prefers the saved theme over the system's", () => {
      stubSystemTheme("dark");
      window.localStorage.setItem("atalaya-theme", "light");

      render(<ThemeToggle />);

      expect(light()).toHaveAttribute("aria-pressed", "true");
      expect(root.dataset.mode).toBe("light");
    });

    it.each(["blue", "", "LIGHT"])("ignores a saved value that is not a theme (%j)", (saved) => {
      stubSystemTheme("light");
      window.localStorage.setItem("atalaya-theme", saved);

      render(<ThemeToggle />);

      expect(light()).toHaveAttribute("aria-pressed", "true");
    });

    it("applies the theme before the first render, as main.tsx does", () => {
      window.localStorage.setItem("atalaya-theme", "light");

      applyTheme(initialTheme());

      expect(root.dataset.mode).toBe("light");
      expect(root.dataset.theme).toBe("light");
    });
  });

  describe("storage that the browser blocks", () => {
    // Privacy modes and blocked cookies make every access to `localStorage` throw.
    const blocked = () => new DOMException("The operation is insecure.", "SecurityError");

    it("takes the system's theme when reading the saved one throws, and applying it does not", () => {
      stubSystemTheme("light");
      vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
        throw blocked();
      });

      expect(initialTheme()).toBe("light");
      expect(() => {
        applyTheme(initialTheme());
      }).not.toThrow();
      expect(root.dataset.mode).toBe("light");
      expect(root.dataset.theme).toBe("light");
    });

    it("still switches the theme when saving it throws", async () => {
      stubSystemTheme("dark");
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw blocked();
      });
      const user = userEvent.setup();
      render(<ThemeToggle />);

      await user.click(light());

      expect(light()).toHaveAttribute("aria-pressed", "true");
      expect(dark()).toHaveAttribute("aria-pressed", "false");
      expect(root.dataset.mode).toBe("light");
      expect(root.dataset.theme).toBe("light");
    });

    it("does not hide an error that is not about storage", () => {
      vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
        throw new TypeError("not a storage error");
      });

      expect(() => initialTheme()).toThrow("not a storage error");
    });
  });

  describe("the change", () => {
    it("switches data-mode and data-theme on <html> together", async () => {
      stubSystemTheme("dark");
      const user = userEvent.setup();
      render(<ThemeToggle />);
      expect(root.dataset.theme).toBe("dark");

      await user.click(light());

      expect(root.dataset.mode).toBe("light");
      expect(root.dataset.theme).toBe("light");
      expect(light()).toHaveAttribute("aria-pressed", "true");
      expect(dark()).toHaveAttribute("aria-pressed", "false");

      await user.click(dark());

      expect(root.dataset.mode).toBe("dark");
      expect(root.dataset.theme).toBe("dark");
      expect(dark()).toHaveAttribute("aria-pressed", "true");
    });

    it("saves only the name of the theme, and nothing else", async () => {
      stubSystemTheme("dark");
      const user = userEvent.setup();
      render(<ThemeToggle />);
      expect(storedEntries()).toEqual({});

      await user.click(light());

      expect(storedEntries()).toEqual({ "atalaya-theme": "light" });
    });

    it("remembers the choice in the next visit", async () => {
      stubSystemTheme("dark");
      const user = userEvent.setup();
      const first = render(<ThemeToggle />);
      await user.click(light());
      first.unmount();
      root.removeAttribute("data-mode");

      render(<ThemeToggle />);

      expect(light()).toHaveAttribute("aria-pressed", "true");
      expect(root.dataset.mode).toBe("light");
    });
  });

  describe("the touch area", () => {
    it("is the button itself by default: no invisible area around it", () => {
      render(<ThemeToggle />);

      for (const button of [dark(), light()]) {
        expect(button.className).not.toContain("before:");
        expect(button).not.toHaveClass("relative");
        expect(button).toHaveClass("p-1.5");
      }
    });

    it("grows to 44 px tall with `touchArea`, with an invisible area that keeps the buttons as they look", () => {
      render(<ThemeToggle touchArea />);

      for (const button of [dark(), light()]) {
        // 26 px of button and 9 px above and below it. The width stays: the buttons touch.
        expect(button).toHaveClass(
          "relative",
          "before:absolute",
          "before:-inset-y-[9px]",
          "before:inset-x-0",
        );
        expect(button).toHaveClass("p-1.5");
        expect(button).not.toHaveClass("before:-inset-x-[9px]");
      }
    });
  });
});
