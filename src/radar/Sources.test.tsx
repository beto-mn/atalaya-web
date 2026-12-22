import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RadarPage } from "./RadarPage";
import {
  jsonResponse,
  manualSource,
  radarItem,
  radarPage,
  radarSource,
  stubCore,
  stubFetch,
} from "./testData";
import { renderWithClient } from "./testRender";

const NOW = new Date(2026, 11, 22, 10, 0);
const at = (hour: number, minute: number) => new Date(2026, 11, 22, hour, minute).toISOString();

const VIDEO_CHANNEL = radarSource({ last_run_at: at(7, 2) });
const FEED_OK = radarSource({
  id: "feed_ok",
  name: "Feed Ejemplo Noticias",
  kind: "rss",
  platform: "web",
  market: "mx",
  account: null,
  last_run_at: at(7, 2),
});
const FEED_FAILING = radarSource({
  id: "feed_failing",
  name: "Feed Ejemplo Tech",
  kind: "rss",
  platform: "web",
  market: "us",
  account: null,
  last_run_at: at(7, 0),
  last_status: "error",
  error_code: "fetch_timeout",
});
const TRENDS_NEVER = radarSource({
  id: "trends_example",
  name: "Tendencias Ejemplo",
  kind: "trends",
  platform: "google_trends",
  market: "us",
  account: null,
  last_run_at: null,
  last_status: "never",
});

// What core lists: the sources of the file and, always, the fixed manual one.
function stubRadar(sources: () => unknown) {
  return stubCore({ items: () => radarPage([radarItem()], null, 1), sources });
}

function renderPage() {
  return renderWithClient(<RadarPage clock={() => NOW} />);
}

describe("the sources", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("the strip over the list", () => {
    it("shows the failing source with its code and how long ago, and the last capture", async () => {
      stubRadar(() => [manualSource(), VIDEO_CHANNEL, FEED_OK, FEED_FAILING]);
      renderPage();

      const title = await screen.findByText("1 fuente con error");
      expect(title).toHaveClass("font-semibold", "text-text");
      const detail = screen.getByText("Feed Ejemplo Tech · fetch_timeout · hace 3 h");
      expect(detail).toHaveClass("font-normal", "text-text-muted");
      expect(screen.getByText("Última captura: hoy 07:02 · 2 de 3 ok")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Ver fuentes" })).toBeInTheDocument();
    });

    it("names the first of several failing sources and counts the rest", async () => {
      stubRadar(() => [
        manualSource(),
        VIDEO_CHANNEL,
        FEED_FAILING,
        { ...FEED_FAILING, id: "feed_failing_2", name: "Feed Ejemplo Dos" },
      ]);
      renderPage();

      expect(await screen.findByText("2 fuentes con error")).toBeInTheDocument();
      expect(
        screen.getByText("Feed Ejemplo Tech y 1 más · fetch_timeout · hace 3 h"),
      ).toBeInTheDocument();
    });

    it("is not drawn when every source is fine", async () => {
      stubRadar(() => [manualSource(), VIDEO_CHANNEL, FEED_OK]);
      renderPage();
      await screen.findAllByRole("article");

      expect(screen.queryByText(/con error/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Sin capturas todavía/)).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Ver fuentes" })).not.toBeInTheDocument();
    });

    it("says there are no captures yet, counting the sources that are configured", async () => {
      stubRadar(() => [
        manualSource(),
        { ...VIDEO_CHANNEL, last_run_at: null, last_status: "never" },
        { ...FEED_OK, last_run_at: null, last_status: "never" },
      ]);
      renderPage();

      expect(
        await screen.findByText("Sin capturas todavía · 2 fuentes configuradas"),
      ).toBeInTheDocument();
    });

    it("takes to the sources with Ver fuentes", async () => {
      stubRadar(() => [manualSource(), VIDEO_CHANNEL, FEED_FAILING]);
      const user = userEvent.setup();
      renderPage();

      await user.click(await screen.findByRole("button", { name: "Ver fuentes" }));

      expect(window.location.search).toBe("?seccion=fuentes");
      expect(await screen.findByText("RADAR DE CONTENIDO · FUENTES")).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Fuentes" })).toHaveAttribute("aria-selected", "true");
    });

    it("leaves the list working when the sources cannot be read", async () => {
      stubRadar(() => jsonResponse({ error_code: "sources_missing" }, 503));
      renderPage();

      expect(await screen.findAllByRole("article")).toHaveLength(1);
      expect(screen.queryByRole("button", { name: "Ver fuentes" })).not.toBeInTheDocument();
    });
  });

  describe("the Fuentes section", () => {
    beforeEach(() => {
      window.history.replaceState(null, "", "/?seccion=fuentes");
    });

    const all = () => [manualSource(), VIDEO_CHANNEL, FEED_OK, FEED_FAILING, TRENDS_NEVER];

    it("summarizes the sources, without counting the manual one", async () => {
      stubRadar(all);
      renderPage();

      expect(await screen.findByText("4 fuentes", { selector: "p span" })).toBeInTheDocument();
      expect(screen.getByText("2 ok")).toBeInTheDocument();
      expect(screen.getByText("1 con error")).toBeInTheDocument();
      expect(screen.getByText("1 sin corrida todavía")).toBeInTheDocument();
      expect(screen.getByText("última corrida hoy 07:02")).toBeInTheDocument();
    });

    it("shows a card for each source with an error", async () => {
      stubRadar(all);
      renderPage();

      const card = within(await screen.findByRole("article"));
      expect(card.getByRole("heading", { name: "Feed Ejemplo Tech" })).toBeInTheDocument();
      expect(card.getByText("Web · EE. UU.")).toBeInTheDocument();
      expect(card.getByText("error")).toBeInTheDocument();
      expect(card.getByText("fetch_timeout · hoy 07:00")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Ver elementos" })).not.toBeInTheDocument();
    });

    it("groups the sources by kind in a table, with the last run and the state of each", async () => {
      stubRadar(all);
      renderPage();
      await screen.findByRole("article");

      expect(screen.getByRole("region", { name: "YouTube" })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "RSS" })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Tendencias" })).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: /Manual/i })).not.toBeInTheDocument();
      const rss = within(screen.getByRole("region", { name: "RSS" }));
      expect(rss.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
        "FUENTE",
        "PLATAFORMA · MERCADO",
        "ÚLTIMA CORRIDA",
        "ESTADO",
      ]);
      const failing = within(rss.getByRole("row", { name: /Feed Ejemplo Tech/ }));
      expect(failing.getByText("Web · EE. UU.")).toBeInTheDocument();
      expect(failing.getByText("hoy 07:00 · falló")).toBeInTheDocument();
      expect(failing.getByText("error")).toBeInTheDocument();
      const ok = within(rss.getByRole("row", { name: /Feed Ejemplo Noticias/ }));
      expect(ok.getByText("Web · México")).toBeInTheDocument();
      expect(ok.getByText("hoy 07:02")).toBeInTheDocument();
      expect(ok.getByText("ok")).toBeInTheDocument();
      const trends = within(screen.getByRole("row", { name: /Tendencias Ejemplo/ }));
      expect(trends.getByText("Google Trends · EE. UU.")).toBeInTheDocument();
      expect(trends.getByText("—")).toBeInTheDocument();
      expect(trends.getByText("sin corrida")).toBeInTheDocument();
    });

    it("shows five of a long group and the rest with Mostrar más", async () => {
      const feeds = Array.from({ length: 8 }, (_unused, index) => ({
        ...FEED_OK,
        id: `feed_${String(index)}`,
        name: `Feed Ejemplo ${String(index)}`,
      }));
      stubRadar(() => [manualSource(), ...feeds]);
      const user = userEvent.setup();
      renderPage();

      const rss = await screen.findByRole("region", { name: "RSS" });
      expect(within(rss).getAllByRole("row")).toHaveLength(1 + 5);
      await user.click(within(rss).getByRole("button", { name: "Mostrar 3 más de RSS" }));

      expect(within(rss).getAllByRole("row")).toHaveLength(1 + 8);
      expect(within(rss).queryByRole("button", { name: /Mostrar/ })).not.toBeInTheDocument();
    });

    it("filters by kind and by state, and with the Con error chip", async () => {
      stubRadar(all);
      const user = userEvent.setup();
      renderPage();
      await screen.findByRole("article");

      await user.click(screen.getByRole("button", { name: "Tipo · Todos" }));
      await user.click(screen.getByRole("option", { name: "YouTube" }));
      expect(screen.getByRole("region", { name: "YouTube" })).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "RSS" })).not.toBeInTheDocument();
      expect(screen.queryByRole("article")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Tipo · YouTube" }));
      await user.click(screen.getByRole("option", { name: "Todos" }));
      await user.click(screen.getByRole("button", { name: "Estado · Todos" }));
      await user.click(screen.getByRole("option", { name: "Sin corrida" }));
      expect(screen.getByRole("region", { name: "Tendencias" })).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "RSS" })).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Estado · Sin corrida" }));
      await user.click(screen.getByRole("option", { name: "Todos" }));
      const chip = screen.getByRole("button", { name: "Con error · 1" });
      await user.click(chip);
      expect(chip).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("button", { name: "Estado · Con error" })).toBeInTheDocument();
      expect(screen.getByText("1 fuente", { selector: "span.text-sm" })).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "YouTube" })).not.toBeInTheDocument();
    });

    it.each([
      ["sources_missing", "El archivo de fuentes falta o no es válido."],
      ["sources_invalid", "El archivo de fuentes falta o no es válido."],
    ])(
      "shows the whole view as an error for the 503 %s, and Reintentar asks again",
      async (code, text) => {
        let failing = true;
        const fetchMock = stubRadar(() =>
          failing ? jsonResponse({ error_code: code }, 503) : [manualSource(), VIDEO_CHANNEL],
        );
        const user = userEvent.setup();
        renderPage();

        const alert = await screen.findByRole("alert");
        expect(
          within(alert).getByText("No se pudo leer la configuración de fuentes"),
        ).toBeInTheDocument();
        expect(within(alert).getByText(new RegExp(text))).toBeInTheDocument();
        expect(within(alert).getByText(code)).toBeInTheDocument();
        expect(alert).toHaveClass("border-danger");
        expect(screen.queryByRole("region")).not.toBeInTheDocument();

        failing = false;
        await user.click(within(alert).getByRole("button", { name: "Reintentar" }));

        expect(await screen.findByRole("region", { name: "YouTube" })).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        const sourceCalls = fetchMock.mock.calls.filter(([url]) => url === "/api/radar/sources");
        expect(sourceCalls.length).toBeGreaterThanOrEqual(2);
      },
    );

    it("shows another error as a failure to load, without the text about the file", async () => {
      stubFetch(() => Promise.reject(new TypeError("Failed to fetch")));
      renderPage();

      const alert = await screen.findByRole("alert");
      expect(within(alert).getByText("No se pudieron cargar las fuentes")).toBeInTheDocument();
      expect(screen.queryByText(/archivo de fuentes/)).not.toBeInTheDocument();
    });
  });
});
