import { act, screen, within } from "@testing-library/react";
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
import { stubViewport } from "./shell/testViewport";

// A URL with a parameter of the radar opens the radar; one without them opens Inicio.
const RADAR_URL = "/?sort=recent";

// The header of both views carries the API status, which asks `GET /api/health`.
const HEALTH_OK = { status: "ok", version: "0.1.0", database: "ok" };

function renderApp(url = "/", width?: number) {
  window.history.replaceState(null, "", url);
  if (width !== undefined) {
    stubViewport({ width });
  }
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

  describe("the shell follows the width of the screen", () => {
    // Only the tab bar has "Más"; both navigations are named "Módulos".
    const tabBar = () => screen.queryByRole("button", { name: "Más" });
    const sidebar = () => screen.queryByRole("complementary", { name: "Barra lateral" });

    it.each([1440, 768])("is the sidebar at %i px, with no tab bar", (width) => {
      renderApp("/", width);

      expect(sidebar()).toBeInTheDocument();
      expect(tabBar()).not.toBeInTheDocument();
    });

    it("is the tab bar at 767 px, with no sidebar", () => {
      renderApp("/", 767);

      expect(tabBar()).toBeInTheDocument();
      expect(sidebar()).not.toBeInTheDocument();
    });

    it("is the sidebar when the browser has no matchMedia", () => {
      renderApp();

      expect(sidebar()).toBeInTheDocument();
      expect(tabBar()).not.toBeInTheDocument();
    });

    it("changes with the width of the screen and keeps the page", async () => {
      window.history.replaceState(null, "", RADAR_URL);
      const resize = stubViewport({ width: 1440 });
      stubCore({
        items: () => radarPage([radarItem()], null, 1),
        sources: () => [manualSource(), radarSource()],
      });
      renderWithClient(<App />);
      await screen.findByRole("heading", { level: 1, name: "Radar de contenido" });

      act(() => {
        resize(390);
      });

      expect(tabBar()).toBeInTheDocument();
      expect(sidebar()).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Radar" })).toHaveAttribute("aria-current", "page");
      expect(screen.getByRole("heading", { level: 1, name: "Radar de contenido" })).toBeVisible();

      act(() => {
        resize(1024);
      });

      expect(sidebar()).toBeInTheDocument();
      expect(tabBar()).not.toBeInTheDocument();
    });
  });

  describe("at 390 px", () => {
    it("opens Inicio with the mobile header and the tab bar", async () => {
      renderApp("/", 390);

      expect(screen.getByRole("button", { name: "Inicio" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(await screen.findByRole("heading", { level: 1, name: "Inicio" })).toBeInTheDocument();
      // One header only, the mobile one: the brand is in it and not in a sidebar.
      expect(screen.getAllByRole("banner")).toHaveLength(1);
      expect(screen.getByText("ATALAYA")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 1, name: "Inicio" })).toHaveClass("text-xl");
    });

    it.each([
      ["Inicio", "/"],
      ["the radar", RADAR_URL],
    ])("has one API status and one theme toggle in the mobile header of %s", async (_name, url) => {
      renderApp(url, 390);

      const header = await screen.findByRole("banner");
      const slot = header.querySelector('[data-part="actions"]');
      expect(await within(header).findByRole("status")).toBeInTheDocument();
      expect(screen.getAllByRole("status", { name: "Estado de la API" })).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Tema oscuro" })).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Tema claro" })).toHaveLength(1);
      expect(slot).toContainElement(screen.getByRole("status", { name: "Estado de la API" }));
      expect(slot).toContainElement(screen.getByRole("button", { name: "Tema oscuro" }));
    });

    it("keeps one API status and one theme toggle in the desktop header, beside the title", async () => {
      renderApp("/", 1440);

      expect(await screen.findByRole("status", { name: "Estado de la API" })).toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: "Tema oscuro" })).toHaveLength(1);
      expect(document.querySelector('[data-part="actions"]')).toBeNull();
    });

    it("has the content at the full width and room under it for the tab bar and the safe area", () => {
      renderApp("/", 390);

      const main = screen.getByRole("main");
      expect(main).toHaveClass("max-md:px-4", "max-md:pt-4");
      expect(main).toHaveClass("max-md:pb-[calc(104px+env(safe-area-inset-bottom))]");
      expect(main.parentElement?.parentElement).toHaveClass("h-dvh");
    });

    it("goes between Inicio and the radar with the tab bar, and the radar has the mobile header", async () => {
      renderApp("/", 390);
      const user = userEvent.setup();

      await user.click(screen.getByRole("button", { name: "Radar" }));

      expect(
        await screen.findByRole("heading", { level: 1, name: "Radar de contenido" }),
      ).toHaveClass("text-xl");
      expect(screen.getAllByRole("banner")).toHaveLength(1);
      expect(screen.getByRole("button", { name: "Radar" })).toHaveAttribute("aria-current", "page");
      expect(screen.getByRole("tablist", { name: "Secciones del radar" })).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Inicio" }));

      expect(await screen.findByRole("heading", { level: 1, name: "Inicio" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Inicio" })).toHaveAttribute(
        "aria-current",
        "page",
      );
    });

    it("clears the parameters of the radar when going to Inicio from the tab bar", async () => {
      renderApp("/?seccion=ideas&fecha=todo", 390);
      const user = userEvent.setup();
      await screen.findByRole("heading", { level: 1, name: "Radar de contenido" });

      await user.click(screen.getByRole("button", { name: "Inicio" }));

      expect(await screen.findByRole("heading", { level: 1, name: "Inicio" })).toBeInTheDocument();
      expect(window.location.search).toBe("");
    });

    it("opens the radar from the links of Inicio and lights Radar in the tab bar", async () => {
      renderApp("/", 390);
      const user = userEvent.setup();

      await user.click(await screen.findByRole("button", { name: "Ver ideas →" }));

      expect(
        await screen.findByRole("heading", { level: 1, name: "Radar de contenido" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Radar" })).toHaveAttribute("aria-current", "page");
      expect(await screen.findByRole("tab", { name: /^Ideas/ })).toHaveAttribute(
        "aria-selected",
        "true",
      );
    });

    it('has Tech Radar and Finanzas as "pronto", and they cannot be opened', () => {
      renderApp("/", 390);

      for (const name of ["Tech Radar, pronto", "Finanzas, pronto"]) {
        expect(screen.getByRole("button", { name })).toBeDisabled();
      }
    });

    it("opens the sheet of Más over the page and closes it to go back to it", async () => {
      renderApp(RADAR_URL, 390);
      const user = userEvent.setup();
      await screen.findByRole("heading", { level: 1, name: "Radar de contenido" });

      await user.click(screen.getByRole("button", { name: "Más" }));

      const sheet = screen.getByRole("dialog", { name: "MÓDULOS" });
      expect(within(sheet).getAllByText("Próximamente")).toHaveLength(4);
      expect(within(sheet).getByText("v0.1 · local")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 1, name: "Radar de contenido" })).toBeVisible();

      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("opens the capture sheet from the + of the bar, over the tab bar", async () => {
      renderApp(RADAR_URL, 390);
      const user = userEvent.setup();
      await screen.findByRole("tablist", { name: "Secciones del radar" });

      await user.click(screen.getByRole("button", { name: "Capturar link" }));

      const sheet = screen.getByRole("dialog", { name: "Capturar link" });
      expect(sheet.querySelector('[data-part="handle"]')).not.toBeNull();
      // The scrim of the capture is over the tab bar; the bar is under it.
      expect(sheet.parentElement).toHaveClass("z-50");
      expect(screen.getByRole("navigation", { name: "Módulos" })).toHaveClass("z-40");
    });
  });
});
