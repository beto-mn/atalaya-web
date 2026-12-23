import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "./App";
import {
  manualSource,
  radarItem,
  radarPage,
  radarSource,
  radarSummary,
  stubCore,
} from "./radar/testData";
import { renderWithClient } from "./radar/testRender";

// A URL with a parameter of the radar opens the radar; one without them opens Inicio.
const RADAR_URL = "/?sort=recent";

// The header of both views carries the API status, which asks `GET /api/health`.
const HEALTH_OK = { status: "ok", version: "0.1.0", database: "ok" };

function renderApp(url = "/") {
  window.history.replaceState(null, "", url);
  stubCore({
    items: () => radarPage([radarItem()], null, 1),
    sources: () => [manualSource(), radarSource()],
    health: () => HEALTH_OK,
    summary: () =>
      radarSummary({
        sources: {
          status: "ok",
          error_count: 1,
          failing: [
            {
              id: "feed_broken",
              name: "Example Feed",
              error_code: "fetch_error",
              last_run_at: "2026-12-21T06:00:00Z",
            },
          ],
        },
      }),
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

  describe("the first view", () => {
    it("opens Inicio when the URL has no parameter of the radar", async () => {
      renderApp("/");

      expect(screen.getByRole("button", { name: "Inicio" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(await screen.findByRole("heading", { level: 1, name: "Inicio" })).toBeInTheDocument();
      expect(await screen.findByRole("button", { name: "Abrir radar" })).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { level: 1, name: "Radar de contenido" }),
      ).not.toBeInTheDocument();
    });

    it("opens Inicio when the URL has only parameters that are not the radar's", async () => {
      renderApp("/?utm_source=newsletter");

      expect(await screen.findByRole("heading", { level: 1, name: "Inicio" })).toBeInTheDocument();
    });

    it("opens the radar when the URL has a parameter of the radar", async () => {
      renderApp("/?seccion=ideas");

      expect(
        await screen.findByRole("heading", { level: 1, name: "Radar de contenido" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Radar de contenido" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(await screen.findByRole("tab", { name: /^Ideas/ })).toHaveAttribute(
        "aria-selected",
        "true",
      );
    });
  });

  describe("the navigation of the modules", () => {
    it("has Radar de contenido active and the radar view in the content area", async () => {
      renderApp(RADAR_URL);

      const radar = screen.getByRole("button", { name: "Radar de contenido" });
      expect(radar).toHaveAttribute("aria-current", "page");
      expect(
        await screen.findByRole("heading", { level: 1, name: "Radar de contenido" }),
      ).toBeInTheDocument();
    });

    it('shows the modules that do not exist as "Pronto", and they cannot be clicked', () => {
      renderApp();

      for (const name of ["Tech Radar", "Finanzas", "Chat", "Hub"]) {
        const row = screen.getByRole("button", { name: `${name}, pronto` });
        expect(row).toBeDisabled();
        expect(within(row).getByText("Pronto")).toBeInTheDocument();
      }
      expect(screen.getAllByText("Pronto")).toHaveLength(4);
      expect(screen.queryByRole("button", { name: "Inicio, pronto" })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Inicio" })).toBeEnabled();
    });

    it("opens the radar from the sidebar and goes back to Inicio", async () => {
      renderApp();
      const user = userEvent.setup();

      await user.click(screen.getByRole("button", { name: "Radar de contenido" }));
      expect(
        await screen.findByRole("heading", { level: 1, name: "Radar de contenido" }),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Inicio" }));
      expect(await screen.findByRole("heading", { level: 1, name: "Inicio" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Inicio" })).toHaveAttribute(
        "aria-current",
        "page",
      );
    });

    it("clears the parameters of the radar when going to Inicio, and keeps the others", async () => {
      renderApp("/?utm_source=newsletter&seccion=ideas&fecha=todo&hits_only=true&sort=hits");
      const user = userEvent.setup();
      await screen.findByRole("heading", { level: 1, name: "Radar de contenido" });

      await user.click(screen.getByRole("button", { name: "Inicio" }));

      expect(await screen.findByRole("heading", { level: 1, name: "Inicio" })).toBeInTheDocument();
      expect(window.location.search).toBe("?utm_source=newsletter");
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
      renderApp(RADAR_URL);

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
      renderApp(RADAR_URL);

      const tablist = await screen.findByRole("tablist", { name: "Secciones del radar" });

      // The glass bar holds the tabs and the capture button. A flex item of a row, so it shrinks
      // to its content; it keeps its own height.
      const bar = tablist.parentElement;
      expect(bar?.parentElement).toHaveClass("flex");
      expect(bar).not.toHaveClass("w-full");
      expect(bar).toHaveClass("h-13");
    });

    it("draws the Todos section with the list icon", async () => {
      renderApp(RADAR_URL);

      const bar = await screen.findByRole("tablist", { name: "Secciones del radar" });

      expect(
        within(bar)
          .getByRole("tab", { name: /^Todos/ })
          .querySelector("svg"),
      ).toHaveClass("lucide-list");
    });

    it("sits in a container that paints the page background, for the tone of the glass", async () => {
      renderApp(RADAR_URL);

      const bar = await screen.findByRole("tablist", { name: "Secciones del radar" });

      expect(bar.closest(".bg-bg")).not.toBeNull();
    });

    it("has the Capturar link button in the bar, after the tabs and outside the tab list", async () => {
      renderApp(RADAR_URL);

      const tablist = await screen.findByRole("tablist", { name: "Secciones del radar" });
      const button = screen.getByRole("button", { name: "Capturar link" });

      expect(tablist).not.toContainElement(button);
      expect(button.parentElement).toBe(tablist.parentElement);
      expect(button).toHaveClass("bg-action", "text-action-fg", "rounded-full");
      expect(button.querySelector("svg")).toHaveClass("lucide-plus");
    });
  });

  describe("the links of Inicio", () => {
    const LINKS = [
      ["Revisar →", "?fecha=todo", /^Nuevos/],
      ["Ver los que pegaron →", "?seccion=todos&hits_only=true", /^Todos/],
      ["Ver ideas →", "?seccion=ideas&fecha=todo", /^Ideas/],
      ["Abrir radar", "", /^Nuevos/],
      ["Ver fuentes →", "?seccion=fuentes", /^Fuentes$/],
    ] as const;

    it.each(LINKS)("%s opens the radar with %j in the URL", async (name, search, tab) => {
      renderApp("/");
      const user = userEvent.setup();

      await user.click(await screen.findByRole("button", { name }));

      expect(
        await screen.findByRole("heading", { level: 1, name: "Radar de contenido" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Radar de contenido" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(window.location.search).toBe(search);
      expect(await screen.findByRole("tab", { name: tab })).toHaveAttribute(
        "aria-selected",
        "true",
      );
    });

    it("lists the radar from Ver los que pegaron with only the hits of the last 7 days", async () => {
      const fetchMock = stubCore({
        items: () => radarPage([radarItem()], null, 1),
        sources: () => [manualSource(), radarSource()],
        health: () => HEALTH_OK,
        summary: () => radarSummary(),
      });
      window.history.replaceState(null, "", "/");
      renderWithClient(<App />);
      const user = userEvent.setup();

      await user.click(await screen.findByRole("button", { name: "Ver los que pegaron →" }));
      await screen.findByRole("tablist", { name: "Secciones del radar" });

      const requests = fetchMock.mock.calls
        .map(([url]) => new URL(url, "http://localhost"))
        .filter((url) => url.pathname === "/api/radar/items");
      expect(requests.length).toBeGreaterThan(0);
      for (const { searchParams } of requests) {
        expect(searchParams.get("hits_only")).toBe("true");
        expect(searchParams.has("since")).toBe(true);
      }
    });
  });
});
