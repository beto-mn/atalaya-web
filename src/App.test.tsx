import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "./App";
import { manualSource, radarItem, radarPage, radarSource, stubCore } from "./radar/testData";
import { renderWithClient } from "./radar/testRender";

function renderApp() {
  stubCore({
    items: () => radarPage([radarItem()], null, 1),
    sources: () => [manualSource(), radarSource()],
  });
  renderWithClient(<App />);
}

describe("App", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("the navigation of the modules", () => {
    it("has Radar de contenido active and the radar view in the content area", async () => {
      renderApp();

      const radar = screen.getByRole("button", { name: "Radar de contenido" });
      expect(radar).toHaveAttribute("aria-current", "page");
      expect(
        await screen.findByRole("heading", { level: 1, name: "Radar de contenido" }),
      ).toBeInTheDocument();
    });

    it('shows the other modules as "Pronto", and they cannot be clicked', () => {
      renderApp();

      for (const name of ["Inicio", "Tech Radar", "Finanzas", "Chat", "Hub"]) {
        const row = screen.getByRole("button", { name: `${name}, pronto` });
        expect(row).toBeDisabled();
        expect(within(row).getByText("Pronto")).toBeInTheDocument();
      }
      expect(screen.getAllByText("Pronto")).toHaveLength(5);
    });

    it("opens and closes the sidebar", async () => {
      renderApp();
      const user = userEvent.setup();
      const sidebar = screen.getByRole("complementary", { name: "Barra lateral" });
      expect(sidebar).toHaveAttribute("data-open", "true");

      await user.click(screen.getByRole("button", { name: "Cerrar barra lateral" }));
      expect(sidebar).toHaveAttribute("data-open", "false");

      await user.click(screen.getByRole("button", { name: "Abrir barra lateral" }));
      expect(sidebar).toHaveAttribute("data-open", "true");
      expect(screen.getByText("v0.1 · local")).toBeInTheDocument();
    });
  });

  describe("the glass bar of the sections", () => {
    it("has the five sections, with Nuevos selected", async () => {
      renderApp();

      const bar = await screen.findByRole("tablist", { name: "Secciones del radar" });
      const tabs = within(bar).getAllByRole("tab");
      expect(tabs.map((tab) => tab.textContent)).toEqual([
        expect.stringMatching(/^Nuevos/),
        expect.stringMatching(/^Ideas/),
        expect.stringMatching(/^Descartados/),
        expect.stringMatching(/^Todos/),
        "Fuentes",
      ]);
      expect(within(bar).getByRole("tab", { name: /^Nuevos/ })).toHaveAttribute(
        "aria-selected",
        "true",
      );
    });

    it("is as wide as its content, not as the whole content area", async () => {
      renderApp();

      const tablist = await screen.findByRole("tablist", { name: "Secciones del radar" });

      // The glass bar holds the tabs and the capture button. A flex item of a row, so it shrinks
      // to its content; it keeps its own height.
      const bar = tablist.parentElement;
      expect(bar?.parentElement).toHaveClass("flex");
      expect(bar).not.toHaveClass("w-full");
      expect(bar).toHaveClass("h-13");
    });

    it("draws the Todos section with the list icon", async () => {
      renderApp();

      const bar = await screen.findByRole("tablist", { name: "Secciones del radar" });

      expect(
        within(bar)
          .getByRole("tab", { name: /^Todos/ })
          .querySelector("svg"),
      ).toHaveClass("lucide-list");
    });

    it("sits in a container that paints the page background, for the tone of the glass", async () => {
      renderApp();

      const bar = await screen.findByRole("tablist", { name: "Secciones del radar" });

      expect(bar.closest(".bg-bg")).not.toBeNull();
    });

    it("has the Capturar link button in the bar, after the tabs and outside the tab list", async () => {
      renderApp();

      const tablist = await screen.findByRole("tablist", { name: "Secciones del radar" });
      const button = screen.getByRole("button", { name: "Capturar link" });

      expect(tablist).not.toContainElement(button);
      expect(button.parentElement).toBe(tablist.parentElement);
      expect(button).toHaveClass("bg-action", "text-action-fg", "rounded-full");
      expect(button.querySelector("svg")).toHaveClass("lucide-plus");
    });
  });
});
