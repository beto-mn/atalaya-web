import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RadarPage } from "./RadarPage";
import {
  jsonResponse,
  manualItem,
  manualSource,
  NEXT_CURSOR,
  radarArticle,
  radarItem,
  radarPage,
  radarSource,
  stubCore,
} from "./testData";
import { stubViewport } from "../shell/testViewport";
import { renderWithClient } from "./testRender";

// A fixed clock. Its date is local, like the dates of the rows.
const NOW = new Date(2026, 11, 22, 10, 0);
const clock = () => NOW;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const since = (ms: number) => new Date(NOW.getTime() - ms).toISOString();

// The totals of the four lists of the bar, as core would count them for the whole radar.
const TOTALS: Record<string, number> = { unreviewed: 138, idea: 12, discarded: 92, all: 242 };

function totalOf(params: URLSearchParams): number {
  return TOTALS[params.get("state") ?? "all"] ?? 0;
}

function itemNumber(number: number) {
  return radarItem({
    id: number.toString(16).padStart(32, "0"),
    title: `Example video ${number.toString()}`,
    url: `https://www.example.com/watch?v=${number.toString()}`,
  });
}

function itemsFrom(first: number, count: number) {
  return Array.from({ length: count }, (_unused, index) => itemNumber(first + index));
}

// The requests of the radar API that the page made, as the query strings they carried.
function itemRequests(fetchMock: ReturnType<typeof stubCore>) {
  return fetchMock.mock.calls
    .map(([url]) => new URL(url, "http://localhost"))
    .filter((url) => url.pathname === "/api/radar/items")
    .map((url) => url.searchParams);
}

function stubRadar(overrides: Parameters<typeof stubCore>[0] = {}) {
  return stubCore({
    items: (params) => radarPage([radarItem(), radarArticle()], null, totalOf(params)),
    sources: () => [manualSource(), radarSource()],
    ...overrides,
  });
}

function renderPage() {
  return renderWithClient(<RadarPage clock={clock} />);
}

const tab = (name: RegExp | string) => screen.getByRole("tab", { name });

describe("RadarPage", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("the counts of the bar and the header", () => {
    it("counts the four lists with one request each and shows them in the bar and the eyebrow", async () => {
      const fetchMock = stubRadar();
      renderPage();

      expect(await screen.findByRole("tab", { name: "Nuevos · 138" })).toBeInTheDocument();
      expect(await screen.findByRole("tab", { name: "Ideas · 12" })).toBeInTheDocument();
      expect(await screen.findByRole("tab", { name: "Descartados · 92" })).toBeInTheDocument();
      expect(await screen.findByRole("tab", { name: "Todos · 242" })).toBeInTheDocument();
      expect(tab("Fuentes")).toBeInTheDocument();
      expect(screen.getByText("RADAR DE CONTENIDO · 138 NUEVOS")).toBeInTheDocument();
      const states = itemRequests(fetchMock).map((params) => params.get("state"));
      expect(states).toHaveLength(4);
      expect(new Set(states)).toEqual(new Set([null, "discarded", "idea", "unreviewed"]));
    });

    it("has the API status and the theme toggle in the header, next to the title", async () => {
      stubRadar({ health: () => ({ status: "ok", version: "0.1.0", database: "ok" }) });
      renderPage();

      const header = screen.getByRole("banner");
      expect(within(header).getByRole("heading", { level: 1 })).toHaveTextContent(
        "Radar de contenido",
      );
      expect(await within(header).findByText("API · ok")).toBeInTheDocument();
      expect(within(header).getByRole("button", { name: "Tema claro" })).toBeInTheDocument();
      expect(within(header).getByRole("button", { name: "Tema oscuro" })).toBeInTheDocument();
    });

    it("names the eyebrow after the active section", async () => {
      window.history.replaceState(null, "", "/?seccion=ideas");
      stubRadar();
      renderPage();

      expect(await screen.findByText("RADAR DE CONTENIDO · 12 IDEAS")).toBeInTheDocument();
    });

    it("counts under the filters that are on, so every count changes when one changes", async () => {
      const fetchMock = stubRadar({
        items: (params) =>
          radarPage(
            [radarItem()],
            null,
            params.get("market") === "mx" ? totalOf(params) / 2 : totalOf(params),
          ),
      });
      const user = userEvent.setup();
      renderPage();
      await screen.findByRole("tab", { name: "Nuevos · 138" });

      await user.click(screen.getByRole("button", { name: "Mercado Todos" }));
      await user.click(screen.getByRole("option", { name: "México" }));

      expect(await screen.findByRole("tab", { name: "Nuevos · 69" })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Ideas · 6" })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Descartados · 46" })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Todos · 121" })).toBeInTheDocument();
      const withMarket = itemRequests(fetchMock).filter((params) => params.get("market") === "mx");
      expect(new Set(withMarket.map((params) => params.get("state")))).toEqual(
        new Set([null, "discarded", "idea", "unreviewed"]),
      );
    });

    it("leaves a count without a number when its request fails, as while it loads", async () => {
      stubRadar({
        items: (params) =>
          params.get("state") === "idea"
            ? jsonResponse({ error_code: "internal_error" }, 500)
            : radarPage([radarItem()], null, totalOf(params)),
      });
      renderPage();

      expect(await screen.findByRole("tab", { name: "Nuevos · 138" })).toBeInTheDocument();
      expect(tab("Ideas")).toBeInTheDocument();
      expect(screen.queryByRole("tab", { name: /^Ideas ·/ })).not.toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Todos · 242" })).toBeInTheDocument();
    });
  });

  describe("the list", () => {
    it("shows each item with its platform, account, title, date, metrics, what hit and state", async () => {
      stubRadar();
      renderPage();

      const rows = await screen.findAllByRole("article");
      const row = within(rows[0] ?? document.body);
      expect(row.getByRole("img", { name: "YouTube" })).toBeInTheDocument();
      expect(row.getByText("Example Channel")).toBeInTheDocument();
      expect(row.getByText("An example video")).toBeInTheDocument();
      expect(row.getByText(/publicado/)).toBeInTheDocument();
      expect(row.getByText("12.4 K")).toBeInTheDocument();
      expect(row.getByText("4.2×")).toBeInTheDocument();
      expect(row.getByText("pegó")).toBeInTheDocument();
      expect(row.getByText("Nuevo")).toBeInTheDocument();
      expect(rows).toHaveLength(2);
    });

    it("opens the original in another tab", async () => {
      stubRadar();
      renderPage();

      const [link] = await screen.findAllByRole("link", { name: "Abrir el original" });

      expect(link).toHaveAttribute("href", "https://www.example.com/watch?v=abc123");
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    });

    it("asks for the new items of the last 7 days, by priority, the first time", async () => {
      const fetchMock = stubRadar();
      renderPage();
      await screen.findAllByRole("article");

      expect(fetchMock).toHaveBeenCalledWith(
        `/api/radar/items?state=unreviewed&since=${encodeURIComponent(since(7 * DAY_MS))}&sort=priority`,
      );
    });

    it("shows the footer with more pages and loads the next one with its cursor", async () => {
      const fetchMock = stubRadar({
        items: (params) => {
          if (params.get("state") !== "unreviewed") {
            return radarPage([radarItem()], null, totalOf(params));
          }
          return params.has("cursor")
            ? radarPage(itemsFrom(50, 20), null, 70)
            : radarPage(itemsFrom(0, 50), NEXT_CURSOR, 70);
        },
      });
      const user = userEvent.setup();
      renderPage();

      expect(await screen.findByText("Mostrando 50 de 70")).toBeInTheDocument();
      expect(screen.getAllByRole("article")).toHaveLength(50);
      await user.click(screen.getByRole("button", { name: "Cargar 50 más" }));

      expect(await screen.findByText("Mostrando 70 de 70 · ya no hay más")).toBeInTheDocument();
      expect(screen.getAllByRole("article")).toHaveLength(70);
      expect(screen.queryByRole("button", { name: /Cargar/ })).not.toBeInTheDocument();
      const withCursor = itemRequests(fetchMock).filter((params) => params.has("cursor"));
      expect(withCursor).toHaveLength(1);
      expect(withCursor[0]?.get("cursor")).toBe(NEXT_CURSOR);
    });

    it("says it is the end of the list when the only page has everything", async () => {
      stubRadar({ items: () => radarPage([radarItem(), radarArticle()], null, 2) });
      renderPage();

      expect(await screen.findByText("Mostrando 2 de 2 · ya no hay más")).toBeInTheDocument();
      expect(screen.getByText("2 elementos")).toBeInTheDocument();
    });
  });

  describe("the states of the list", () => {
    it("shows skeletons, the loading eyebrow and a bar without numbers while it loads", () => {
      stubCore({
        items: () => new Promise<never>(() => undefined),
        sources: () => [manualSource(), radarSource()],
      });
      renderPage();

      expect(document.querySelectorAll('[data-part="skeleton"]')).toHaveLength(6);
      expect(screen.getByText("RADAR DE CONTENIDO · CARGANDO")).toBeInTheDocument();
      expect(screen.getByText("Cargando…", { selector: "span:not(.sr-only)" })).toBeInTheDocument();
      expect(tab("Nuevos")).toBeInTheDocument();
      expect(tab("Ideas")).toBeInTheDocument();
      expect(tab("Descartados")).toBeInTheDocument();
      expect(screen.queryByRole("article")).not.toBeInTheDocument();
    });

    it("says there are no captures when no section has an item and no filter is on", async () => {
      stubRadar({
        items: () => radarPage([], null, 0),
        sources: () => [manualSource(), radarSource({ last_run_at: null, last_status: "never" })],
      });
      renderPage();

      expect(await screen.findByText("Todavía no hay capturas")).toBeInTheDocument();
      expect(screen.getByText(/Las fuentes corren una vez al día/)).toBeInTheDocument();
      expect(screen.queryByText(/pegar un link/)).not.toBeInTheDocument();
      expect(screen.getByText("RADAR DE CONTENIDO · 0 NUEVOS")).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Todos · 0" })).toBeInTheDocument();
    });

    it("does not say there are no captures when the four counts are 0 but the sources did run", async () => {
      stubRadar({ items: () => radarPage([], null, 0) });
      renderPage();

      expect(await screen.findByText("Nada en esta sección")).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Todos · 0" })).toBeInTheDocument();
      expect(screen.queryByText("Todavía no hay capturas")).not.toBeInTheDocument();
    });

    it("does not say there are no captures when the sources fail to load", async () => {
      stubRadar({
        items: () => radarPage([], null, 0),
        sources: () => jsonResponse({ error_code: "sources_missing" }, 503),
      });
      renderPage();

      expect(await screen.findByText("Nada en esta sección")).toBeInTheDocument();
      expect(screen.queryByText("Todavía no hay capturas")).not.toBeInTheDocument();
    });

    it("does not say there are no captures while the sources load", async () => {
      stubCore({
        items: () => radarPage([], null, 0),
        sources: () => new Promise<never>(() => undefined),
      });
      renderPage();

      expect(await screen.findByRole("tab", { name: "Todos · 0" })).toBeInTheDocument();
      expect(screen.queryByText("Todavía no hay capturas")).not.toBeInTheDocument();
    });

    it("says how many the section has without the filters when they leave the list empty", async () => {
      window.history.replaceState(null, "", "/?hits_only=true");
      const fetchMock = stubRadar({
        items: (params) =>
          params.has("hits_only") ? radarPage([], null, 0) : radarPage([radarItem()], null, 138),
      });
      renderPage();

      expect(await screen.findByText("RADAR DE CONTENIDO · 0 DE 138 NUEVOS")).toBeInTheDocument();
      // The query "Limpiar filtros" would give: the section, the default filters and date.
      const unfiltered = itemRequests(fetchMock).filter((params) => !params.has("hits_only"));
      expect(unfiltered).toHaveLength(1);
      expect(unfiltered[0]?.get("state")).toBe("unreviewed");
      expect(unfiltered[0]?.get("since")).toBe(since(7 * DAY_MS));
    });

    it("says only 0 while the total without filters loads or if it fails", async () => {
      window.history.replaceState(null, "", "/?hits_only=true");
      stubRadar({
        items: (params) =>
          params.has("hits_only")
            ? radarPage([], null, 0)
            : jsonResponse({ error_code: "internal_error" }, 500),
      });
      renderPage();

      expect(await screen.findByText("Nada con estos filtros")).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByText("RADAR DE CONTENIDO · 0 NUEVOS")).toBeInTheDocument();
      });
    });

    it("does not ask for the total without filters when the filtered list has items", async () => {
      window.history.replaceState(null, "", "/?hits_only=true");
      const fetchMock = stubRadar();
      renderPage();
      await screen.findAllByRole("article");

      expect(itemRequests(fetchMock).every((params) => params.get("hits_only") === "true")).toBe(
        true,
      );
    });

    it("says nothing matches the filters, with how to clear them, when a filter is on", async () => {
      window.history.replaceState(null, "", "/?hits_only=true");
      stubRadar({ items: () => radarPage([], null, 0) });
      renderPage();

      expect(await screen.findByText("Nada con estos filtros")).toBeInTheDocument();
      expect(
        screen.getByText(
          "Ningún elemento de los últimos 7 días pegó (≥ 3×) con los filtros actuales. Prueba otra fecha o quita algún filtro.",
        ),
      ).toBeInTheDocument();
      expect(screen.getByText("0 elementos")).toBeInTheDocument();
    });

    it("describes the filters in the text of the empty list", async () => {
      window.history.replaceState(null, "", "/?market=us&fecha=todo");
      stubRadar({ items: () => radarPage([], null, 0) });
      renderPage();

      expect(
        await screen.findByText(
          "Ningún elemento coincide con los filtros actuales. Quita algún filtro.",
        ),
      ).toBeInTheDocument();
    });

    it('goes back to the defaults with "Limpiar filtros" and keeps the section', async () => {
      window.history.replaceState(
        null,
        "",
        "/?seccion=ideas&market=mx&platform=web&fecha=30d&hits_only=true&sort=hits",
      );
      const fetchMock = stubRadar({
        items: (params) =>
          params.has("market") ? radarPage([], null, 0) : radarPage([radarItem()], null, 1),
      });
      const user = userEvent.setup();
      renderPage();

      await user.click(await screen.findByRole("button", { name: "Limpiar filtros" }));

      expect(await screen.findAllByRole("article")).toHaveLength(1);
      expect(window.location.search).toBe("?seccion=ideas&sort=hits");
      expect(screen.getByRole("button", { name: "Mercado Todos" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Fecha 7 días" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Solo los que pegaron (≥ 3×)" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      // The list, which keeps its order; the count of the section has the default one.
      const ofList = itemRequests(fetchMock).filter(
        (params) => params.get("state") === "idea" && params.get("sort") === "hits",
      );
      const last = ofList.at(-1);
      expect(last).toBeDefined();
      expect(last?.has("market")).toBe(false);
      expect(last?.has("hits_only")).toBe(false);
    });

    it("says the section is empty when a section has no items and no filter is on", async () => {
      window.history.replaceState(null, "", "/?seccion=ideas");
      stubRadar({
        items: (params) =>
          params.get("state") === "idea"
            ? radarPage([], null, 0)
            : radarPage([radarItem()], null, totalOf(params)),
      });
      renderPage();

      expect(await screen.findByText("Nada en esta sección")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Limpiar filtros" })).not.toBeInTheDocument();
    });

    it("shows the error of the API with the filters kept, and Reintentar asks again", async () => {
      window.history.replaceState(null, "", "/?market=mx");
      let failing = true;
      const fetchMock = stubRadar({
        items: (params) =>
          failing
            ? jsonResponse({ error_code: "internal_error" }, 500)
            : radarPage([radarItem()], null, totalOf(params)),
      });
      const user = userEvent.setup();
      renderPage();

      const alert = await screen.findByRole("alert");
      expect(within(alert).getByText("No se pudo cargar el radar")).toBeInTheDocument();
      expect(alert).toHaveClass("border-danger");
      // No count to show, and it is not loading anymore.
      expect(screen.getByText("RADAR DE CONTENIDO")).toBeInTheDocument();
      expect(screen.queryByText(/CARGANDO/)).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Mercado México" })).toBeInTheDocument();
      expect(screen.queryByRole("article")).not.toBeInTheDocument();

      failing = false;
      const before = itemRequests(fetchMock).length;
      await user.click(within(alert).getByRole("button", { name: "Reintentar" }));

      expect(await screen.findAllByRole("article")).toHaveLength(1);
      expect(itemRequests(fetchMock).length).toBeGreaterThan(before);
      expect(window.location.search).toBe("?market=mx");
    });

    it("shows the same error when core rejects the request with a 422", async () => {
      stubRadar({ items: () => jsonResponse({ error_code: "validation_error" }, 422) });
      renderPage();

      expect(await screen.findByText("No se pudo cargar el radar")).toBeInTheDocument();
    });

    it("keeps the list and says so when the next page fails", async () => {
      let failNext = false;
      stubRadar({
        items: (params) => {
          if (params.get("state") !== "unreviewed") {
            return radarPage([radarItem()], null, totalOf(params));
          }
          return params.has("cursor") && failNext
            ? jsonResponse({ error_code: "internal_error" }, 500)
            : radarPage(itemsFrom(0, 50), NEXT_CURSOR, 70);
        },
      });
      const user = userEvent.setup();
      renderPage();
      await screen.findByText("Mostrando 50 de 70");

      failNext = true;
      await user.click(screen.getByRole("button", { name: "Cargar 50 más" }));

      expect(await screen.findByText("No se pudo cargar más.")).toBeInTheDocument();
      expect(screen.getAllByRole("article")).toHaveLength(50);
      expect(screen.getByRole("button", { name: "Cargar 50 más" })).toBeEnabled();
    });
  });

  describe("the sections", () => {
    it.each([
      ["Ideas", "?seccion=ideas", "idea"],
      ["Descartados", "?seccion=descartados", "discarded"],
      ["Todos", "?seccion=todos", null],
    ])("%s writes %s in the URL and lists its items", async (name, search, state) => {
      const fetchMock = stubRadar();
      const user = userEvent.setup();
      renderPage();
      await screen.findAllByRole("article");

      await user.click(tab(new RegExp(`^${name}`)));

      expect(window.location.search).toBe(search);
      expect(tab(new RegExp(`^${name}`))).toHaveAttribute("aria-selected", "true");
      expect(tab(/^Nuevos/)).toHaveAttribute("aria-selected", "false");
      await waitFor(() => {
        expect(itemRequests(fetchMock).at(-1)?.get("state") ?? null).toBe(state);
      });
    });

    it("goes back to Nuevos without writing anything", async () => {
      window.history.replaceState(null, "", "/?seccion=todos");
      stubRadar();
      const user = userEvent.setup();
      renderPage();
      expect(await screen.findByRole("tab", { name: /^Todos/ })).toHaveAttribute(
        "aria-selected",
        "true",
      );

      await user.click(tab(/^Nuevos/));

      expect(window.location.search).toBe("");
      expect(tab(/^Nuevos/)).toHaveAttribute("aria-selected", "true");
    });

    it("takes the active section from the URL", async () => {
      window.history.replaceState(null, "", "/?seccion=descartados");
      stubRadar();
      renderPage();

      expect(await screen.findByRole("tab", { name: /^Descartados/ })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      expect(await screen.findByText("RADAR DE CONTENIDO · 92 DESCARTADOS")).toBeInTheDocument();
    });

    it("does not list items in Fuentes: it shows the sources", async () => {
      window.history.replaceState(null, "", "/?seccion=fuentes");
      stubRadar();
      renderPage();

      expect(await screen.findByText("RADAR DE CONTENIDO · FUENTES")).toBeInTheDocument();
      expect(await screen.findByText("1 ok")).toBeInTheDocument();
      expect(screen.queryByRole("article")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Mercado Todos" })).not.toBeInTheDocument();
    });
  });

  describe("the filters and the order", () => {
    it("start with the defaults of the view", async () => {
      stubRadar();
      renderPage();

      for (const name of [
        "Mercado Todos",
        "Plataforma Todas",
        "Cuenta Todas",
        "Formato Todos",
        "Fecha 7 días",
        "Orden Puntaje",
      ]) {
        expect(screen.getByRole("button", { name })).toBeInTheDocument();
      }
      expect(screen.getByRole("button", { name: "Solo los que pegaron (≥ 3×)" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      expect(screen.getByRole("button", { name: "Solo los que pegaron (≥ 3×)" })).toHaveClass(
        "h-7",
      );
      expect(window.location.search).toBe("");
      await screen.findAllByRole("article");
    });

    it.each([
      ["Mercado Todos", "México", "?market=mx", "market", "mx"],
      ["Mercado Todos", "EE. UU.", "?market=us", "market", "us"],
      ["Mercado Todos", "China", "?market=cn", "market", "cn"],
      ["Plataforma Todas", "YouTube", "?platform=youtube", "platform", "youtube"],
      ["Plataforma Todas", "Tendencias", "?platform=google_trends", "platform", "google_trends"],
      [
        "Plataforma Todas",
        "Creative Center",
        "?platform=creative_center",
        "platform",
        "creative_center",
      ],
      ["Cuenta Todas", "Example Channel", "?account=Example+Channel", "account", "Example Channel"],
      ["Formato Todos", "Tendencia", "?format=trend", "format", "trend"],
      ["Formato Todos", "Post", "?format=post", "format", "post"],
      ["Formato Todos", "Video largo", "?format=long_video", "format", "long_video"],
      ["Orden Puntaje", "Más pegaron", "?sort=hits", "sort", "hits"],
    ])("%s → %s writes %s and asks core for it", async (chip, option, search, param, value) => {
      const fetchMock = stubRadar();
      const user = userEvent.setup();
      renderPage();
      await screen.findAllByRole("article");

      await user.click(screen.getByRole("button", { name: chip }));
      await user.click(screen.getByRole("option", { name: option }));

      expect(window.location.search).toBe(search);
      await waitFor(() => {
        const last = itemRequests(fetchMock).filter((params) => params.get(param) === value);
        expect(last.length).toBeGreaterThan(0);
      });
      expect(screen.getByRole("button", { name: new RegExp(` ${option}$`) })).toBeInTheDocument();
    });

    it.each([
      ["24 h", "?fecha=24h", 24 * HOUR_MS],
      ["30 días", "?fecha=30d", 30 * DAY_MS],
    ])(
      "Fecha → %s writes %s and asks for the since of that long before the clock",
      async (option, search, span) => {
        const fetchMock = stubRadar();
        const user = userEvent.setup();
        renderPage();
        await screen.findAllByRole("article");

        await user.click(screen.getByRole("button", { name: "Fecha 7 días" }));
        await user.click(screen.getByRole("option", { name: option }));

        expect(window.location.search).toBe(search);
        await waitFor(() => {
          expect(itemRequests(fetchMock).at(-1)?.get("since")).toBe(since(span));
        });
      },
    );

    it("sends no since for Todo and writes fecha=todo", async () => {
      const fetchMock = stubRadar();
      const user = userEvent.setup();
      renderPage();
      await screen.findAllByRole("article");

      await user.click(screen.getByRole("button", { name: "Fecha 7 días" }));
      await user.click(screen.getByRole("option", { name: "Todo" }));

      expect(window.location.search).toBe("?fecha=todo");
      await waitFor(() => {
        expect(itemRequests(fetchMock).at(-1)?.has("since")).toBe(false);
      });
    });

    it("turns Solo los que pegaron on and off, in the URL and in the request", async () => {
      const fetchMock = stubRadar();
      const user = userEvent.setup();
      renderPage();
      await screen.findAllByRole("article");
      const chip = screen.getByRole("button", { name: "Solo los que pegaron (≥ 3×)" });

      await user.click(chip);

      expect(chip).toHaveAttribute("aria-pressed", "true");
      expect(window.location.search).toBe("?hits_only=true");
      await waitFor(() => {
        expect(itemRequests(fetchMock).at(-1)?.get("hits_only")).toBe("true");
      });

      await user.click(chip);

      expect(chip).toHaveAttribute("aria-pressed", "false");
      expect(window.location.search).toBe("");
    });

    it("turns a filter off with its first option", async () => {
      window.history.replaceState(null, "", "/?market=mx&platform=web");
      stubRadar();
      const user = userEvent.setup();
      renderPage();

      await user.click(screen.getByRole("button", { name: "Mercado México" }));
      await user.click(screen.getByRole("option", { name: "Todos" }));

      expect(window.location.search).toBe("?platform=web");
    });

    it("offers the accounts of the sources, once each, and not the manual source", async () => {
      stubRadar({
        sources: () => [
          manualSource(),
          radarSource(),
          radarSource({ id: "second_video", name: "Second Video", account: "Example Channel" }),
          radarSource({
            id: "feed_example",
            name: "Feed Example",
            kind: "rss",
            platform: "web",
            account: null,
          }),
          radarSource({ id: "other_channel", name: "Other Channel", account: "Other Channel" }),
        ],
      });
      const user = userEvent.setup();
      renderPage();
      await screen.findAllByRole("article");

      await user.click(screen.getByRole("button", { name: "Cuenta Todas" }));

      const listbox = screen.getByRole("listbox", { name: "Cuenta" });
      const options = within(listbox).getAllByRole("option");
      expect(options.map((option) => option.textContent)).toEqual([
        "Todas",
        "Example Channel",
        "Other Channel",
      ]);
      // The menu of the desktop has no height of its own: only the sheet of filters gives it one.
      expect(listbox).not.toHaveClass("max-h-64");
      expect(listbox).not.toHaveClass("overflow-y-auto");
    });

    it("reads every filter from the URL, and puts them in the requests", async () => {
      window.history.replaceState(
        null,
        "",
        "/?seccion=todos&market=cn&platform=web&account=Example+Channel&format=article" +
          "&fecha=24h&hits_only=true&sort=hits",
      );
      const fetchMock = stubRadar();
      renderPage();

      expect(screen.getByRole("button", { name: "Mercado China" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Plataforma Web" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Cuenta Example Channel" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Formato Artículo" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Fecha 24 h" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Orden Más pegaron" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Solo los que pegaron (≥ 3×)" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          "/api/radar/items?market=cn&platform=web&account=Example+Channel&format=article" +
            `&since=${encodeURIComponent(since(24 * HOUR_MS))}&hits_only=true&sort=hits`,
        );
      });
    });

    it("gives the defaults when the URL has a value that the view does not have", async () => {
      window.history.replaceState(null, "", "/?market=br&seccion=archivo&fecha=1y&sort=bogus");
      stubRadar();
      renderPage();

      expect(screen.getByRole("button", { name: "Mercado Todos" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Fecha 7 días" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Orden Puntaje" })).toBeInTheDocument();
      expect(tab(/^Nuevos/)).toHaveAttribute("aria-selected", "true");
      await screen.findAllByRole("article");
    });

    it("counts the elements that meet the filters", async () => {
      stubRadar({ items: (params) => radarPage([radarItem()], null, totalOf(params)) });
      renderPage();

      expect(await screen.findByText("138 elementos")).toBeInTheDocument();
    });
  });

  describe("at 390 px", () => {
    function renderMobile() {
      stubViewport({ width: 390 });
      stubRadar();
      renderPage();
    }

    it("has the mobile header: the brand, the eyebrow, the title and the controls at the right", async () => {
      renderMobile();

      expect(await screen.findByText("RADAR · 138 NUEVOS")).toBeInTheDocument();
      expect(screen.getAllByRole("banner")).toHaveLength(1);
      expect(screen.getByText("ATALAYA")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 1, name: "Radar de contenido" })).toHaveClass(
        "font-display",
        "text-xl",
      );
      const slot = screen.getByRole("banner").querySelector('[data-part="actions"]');
      expect(slot).toContainElement(screen.getByRole("status", { name: "Estado de la API" }));
      expect(slot).toContainElement(screen.getByRole("button", { name: "Tema oscuro" }));
    });

    it("keeps the header of the desktop above 768 px, with no brand", async () => {
      stubViewport({ width: 768 });
      stubRadar();
      renderPage();

      expect(await screen.findByText("RADAR DE CONTENIDO · 138 NUEVOS")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 1, name: "Radar de contenido" })).toHaveClass(
        "text-2xl",
      );
      expect(screen.queryByText("ATALAYA")).not.toBeInTheDocument();
    });

    it("has the compact bar: the active section with its name, the others an icon and their count", async () => {
      renderMobile();

      await screen.findByRole("tab", { name: "Ideas · 12" });
      const bar = screen.getByRole("tablist", { name: "Secciones del radar" });
      const tabs = within(bar).getAllByRole("tab");
      expect(tabs.map((item) => item.textContent)).toEqual([
        "Nuevos",
        "12",
        "92",
        "242",
        "Fuentes",
      ]);
      expect(tab("Descartados · 92")).toBeInTheDocument();
      expect(tab("Todos · 242")).toBeInTheDocument();
      expect(tab(/^Nuevos/)).toHaveAttribute("aria-selected", "true");
      expect(bar.parentElement).toHaveClass("w-full", "p-[5px]");
    });

    it("shortens the eyebrow to RADAR in every state of the header", async () => {
      renderMobile();
      expect(screen.getByText("RADAR · CARGANDO")).toBeInTheDocument();
      expect(await screen.findByText("RADAR · 138 NUEVOS")).toBeInTheDocument();
      expect(screen.queryByText(/RADAR DE CONTENIDO/)).not.toBeInTheDocument();
    });

    describe("the eyebrow", () => {
      it("counts the sources in Fuentes: 22 of them", async () => {
        window.history.replaceState(null, "", "/?seccion=fuentes");
        stubViewport({ width: 390 });
        stubRadar({
          sources: () => [
            manualSource(),
            ...Array.from({ length: 22 }, (_unused, index) =>
              radarSource({ id: `feed_${String(index)}`, name: `Example Feed ${String(index)}` }),
            ),
          ],
        });
        renderPage();

        expect(await screen.findByText("RADAR · 22 FUENTES")).toBeInTheDocument();
      });

      it("says only how many of the section's items the filters left: RADAR · 0 DE 142", async () => {
        window.history.replaceState(null, "", "/?hits_only=true");
        stubViewport({ width: 390 });
        stubRadar({
          items: (params) =>
            params.has("hits_only") ? radarPage([], null, 0) : radarPage([radarItem()], null, 142),
        });
        renderPage();

        expect(await screen.findByText("RADAR · 0 DE 142")).toBeInTheDocument();
      });

      it("says 0 ELEMENTOS when nothing was captured and no filter is on", async () => {
        stubViewport({ width: 390 });
        stubRadar({ items: () => radarPage([], null, 0) });
        renderPage();

        expect(await screen.findByText("RADAR · 0 ELEMENTOS")).toBeInTheDocument();
      });

      it("keeps the noun of the section when it is empty but the radar is not", async () => {
        window.history.replaceState(null, "", "/?seccion=ideas");
        stubViewport({ width: 390 });
        stubRadar({
          items: (params) =>
            radarPage([radarItem()], null, params.get("state") === "idea" ? 0 : totalOf(params)),
        });
        renderPage();

        expect(await screen.findByText("RADAR · 0 IDEAS")).toBeInTheDocument();
      });

      it("is only RADAR when the counts fail", async () => {
        stubViewport({ width: 390 });
        stubRadar({ items: () => jsonResponse({ error_code: "internal_error" }, 500) });
        renderPage();

        await screen.findByRole("alert");
        expect(screen.getByText("RADAR")).toBeInTheDocument();
        expect(screen.queryByText(/CARGANDO/)).not.toBeInTheDocument();
      });

      it("is only RADAR when the sources of Fuentes fail", async () => {
        window.history.replaceState(null, "", "/?seccion=fuentes");
        stubViewport({ width: 390 });
        stubRadar({ sources: () => jsonResponse({ error_code: "internal_error" }, 500) });
        renderPage();

        expect(await screen.findByText("RADAR")).toBeInTheDocument();
        expect(screen.queryByText(/CARGANDO/)).not.toBeInTheDocument();
      });

      it("is RADAR · CARGANDO while the sources of Fuentes load", () => {
        window.history.replaceState(null, "", "/?seccion=fuentes");
        stubViewport({ width: 390 });
        stubRadar({ sources: () => new Promise<never>(() => undefined) });
        renderPage();

        expect(screen.getByText("RADAR · CARGANDO")).toBeInTheDocument();
      });
    });

    it("keeps the active name without its count while the count is in its accessible name", async () => {
      window.history.replaceState(null, "", "/?seccion=descartados");
      renderMobile();

      const active = await screen.findByRole("tab", { name: "Descartados · 92" });
      expect(active).toHaveAttribute("aria-selected", "true");
      expect(active).toHaveTextContent(/^Descartados$/);
      expect(screen.getByText("RADAR · 92 DESCARTADOS")).toBeInTheDocument();
    });

    it("shows a dash under the icon of a section whose count is not known yet", () => {
      renderMobile();

      const bar = screen.getByRole("tablist", { name: "Secciones del radar" });
      expect(within(bar).getByRole("tab", { name: "Ideas" })).toHaveTextContent("—");
    });

    it("changes the section with a tap on its icon, and with the arrows", async () => {
      renderMobile();
      const user = userEvent.setup();
      await screen.findByRole("tab", { name: "Ideas · 12" });

      await user.click(tab("Ideas · 12"));

      expect(tab("Ideas · 12")).toHaveAttribute("aria-selected", "true");
      expect(tab("Ideas · 12")).toHaveTextContent(/^Ideas$/);
      expect(tab("Nuevos · 138")).toHaveAttribute("aria-selected", "false");
      expect(tab("Nuevos · 138")).toHaveTextContent(/^138$/);
      expect(screen.getByText("RADAR · 12 IDEAS")).toBeInTheDocument();
      expect(window.location.search).toContain("seccion=ideas");

      await user.keyboard("{ArrowRight}");
      expect(tab("Descartados · 92")).toHaveFocus();
      await user.keyboard("{Enter}");
      expect(tab("Descartados · 92")).toHaveAttribute("aria-selected", "true");
    });

    it("shows the name of Fuentes when it is active and when it is not", async () => {
      renderMobile();
      const user = userEvent.setup();
      await screen.findByRole("tab", { name: "Ideas · 12" });
      expect(tab("Fuentes")).toHaveTextContent("Fuentes");

      await user.click(tab("Fuentes"));

      expect(tab("Fuentes")).toHaveAttribute("aria-selected", "true");
      expect(await screen.findByText("RADAR · 1 FUENTE")).toBeInTheDocument();
    });

    it("has a + of 42 px, in the action color, that opens the capture sheet", async () => {
      renderMobile();
      const user = userEvent.setup();
      await screen.findByRole("tab", { name: "Ideas · 12" });
      const plus = screen.getByRole("button", { name: "Capturar link" });

      expect(plus).toHaveClass("size-[42px]", "bg-action", "text-action-fg", "rounded-full");
      expect(plus.querySelector("svg")).toHaveClass("lucide-plus");
      expect(within(plus).queryByText("Capturar link")).not.toBeInTheDocument();
      expect(plus.parentElement).toBe(tab(/^Nuevos/).parentElement?.parentElement);

      await user.click(plus);

      const sheet = screen.getByRole("dialog", { name: "Capturar link" });
      expect(sheet.querySelector('[data-part="handle"]')).not.toBeNull();
      expect(plus).not.toHaveFocus();
    });

    it("keeps the button of the desktop, with its name, above 768 px", async () => {
      stubViewport({ width: 1024 });
      stubRadar();
      renderPage();
      await screen.findByRole("tab", { name: "Ideas · 12" });

      expect(screen.getByRole("button", { name: "Capturar link" })).toHaveTextContent(
        "Capturar link",
      );
      expect(tab("Ideas · 12")).toHaveTextContent("Ideas · 12");
    });

    it("floats the toast 14 px above the frame of the tab bar", async () => {
      stubViewport({ width: 390 });
      stubRadar({ capture: () => jsonResponse(manualItem(), 201) });
      renderPage();
      const user = userEvent.setup();
      await screen.findByRole("tab", { name: "Ideas · 12" });
      expect(screen.queryByText("Link capturado · aparece en Nuevos")).not.toBeInTheDocument();

      // A manual capture ends in a toast; the + of the bar starts it.
      await user.click(screen.getByRole("button", { name: "Capturar link" }));
      await user.type(screen.getByLabelText("URL del contenido"), "https://www.example.com/p/abc");
      await user.click(screen.getByRole("button", { name: "Plataforma" }));
      await user.click(screen.getByRole("option", { name: "Instagram" }));
      await user.click(
        within(screen.getByRole("dialog")).getByRole("button", { name: "Capturar link" }),
      );

      const toast = (await screen.findByText("Link capturado · aparece en Nuevos")).closest(
        '[role="status"]',
      );
      expect(toast?.parentElement).toHaveClass(
        "max-md:fixed",
        "max-md:bottom-[calc(118px+env(safe-area-inset-bottom))]",
        "max-md:z-70",
      );
    });
  });
});
