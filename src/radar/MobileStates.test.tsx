import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RadarSource } from "../api/radar";
import { stubViewport } from "../shell/testViewport";
import { RadarPage } from "./RadarPage";
import {
  jsonResponse,
  manualSource,
  radarItem,
  radarPage,
  radarSource,
  stubCore,
} from "./testData";
import { renderWithClient } from "./testRender";
import { element } from "../testElement";

// The states of the radar below 768 px: loading, empty, error, the strip over the list and Fuentes.

const NOW = new Date(2026, 11, 22, 10, 0);
const at = (hour: number, minute: number) => new Date(2026, 11, 22, hour, minute).toISOString();

const FAILING = radarSource({
  id: "feed_failing",
  name: "Feed Ejemplo Tech",
  kind: "rss",
  platform: "web",
  market: "us",
  account: "tech.example.com",
  last_run_at: at(7, 0),
  last_status: "error",
  error_code: "fetch_timeout",
});

function sources(youtube: number, rss: number, trends: number): RadarSource[] {
  return [
    manualSource(),
    ...Array.from({ length: youtube }, (_unused, index) =>
      radarSource({
        id: `channel_${String(index)}`,
        name: `Canal Ejemplo ${String(index + 1)}`,
        account: `@canal${String(index + 1)}`,
        last_run_at: at(7, 2),
      }),
    ),
    ...Array.from({ length: rss - 1 }, (_unused, index) =>
      radarSource({
        id: `feed_${String(index)}`,
        name: `Feed Ejemplo ${String(index + 1)}`,
        kind: "rss",
        platform: "web",
        market: "mx",
        account: null,
        last_run_at: at(7, 2),
      }),
    ),
    FAILING,
    ...Array.from({ length: trends }, (_unused, index) =>
      radarSource({
        id: `trends_${String(index)}`,
        name: `Tendencias Ejemplo ${String(index + 1)}`,
        kind: "trends",
        platform: "google_trends",
        market: "us",
        account: null,
        last_run_at: null,
        last_status: "never",
      }),
    ),
  ];
}

const NEVER_RUN = [
  manualSource(),
  ...Array.from({ length: 22 }, (_unused, index) =>
    radarSource({
      id: `feed_${String(index)}`,
      name: `Feed Ejemplo ${String(index)}`,
      last_run_at: null,
      last_status: "never",
    }),
  ),
];

function setUp(handlers: Parameters<typeof stubCore>[0], width = 390) {
  stubViewport({ width });
  const core = stubCore({
    items: () => radarPage([radarItem()], null, 1),
    sources: () => [manualSource(), radarSource()],
    ...handlers,
  });
  renderWithClient(<RadarPage clock={() => NOW} />);
  return core;
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });

describe("the states of the radar at 390 px", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("loading", () => {
    it("shows three cards of bars, the shape of the card, and says it loads", () => {
      setUp({ items: () => new Promise<never>(() => undefined) });

      const loading = screen.getAllByRole("status").find((item) => item.getAttribute("aria-busy"));
      expect(loading).toBeDefined();
      const cards = element(loading).querySelectorAll('[data-part="skeleton"]');
      expect(cards).toHaveLength(3);
      for (const card of cards) {
        expect(card).toHaveClass("flex-col", "gap-3", "p-4", "rounded-[20px]", "bg-surface");
        expect(card.children).toHaveLength(5);
      }
      expect(within(element(loading)).getByText("Cargando…")).toBeInTheDocument();
      expect(loading).toHaveClass("gap-3");
    });

    it("keeps the six rows of the desktop at 768 px and above", () => {
      setUp({ items: () => new Promise<never>(() => undefined) }, 1024);

      const loading = screen.getAllByRole("status").find((item) => item.getAttribute("aria-busy"));
      expect(element(loading).querySelectorAll('[data-part="skeleton"]')).toHaveLength(6);
    });
  });

  describe("empty", () => {
    it("by filter: an icon, the text without the span of the date and Limpiar filtros", async () => {
      window.history.replaceState(null, "", "/?hits_only=true");
      setUp({
        items: (params) =>
          params.has("hits_only") ? radarPage([], null, 0) : radarPage([radarItem()], null, 142),
      });
      const user = userEvent.setup();

      const empty = element((await screen.findByText("Nada con estos filtros")).closest("section"));

      expect(
        within(empty).getByText(
          "Ningún elemento pegó (≥ 3×) con los filtros actuales. Prueba otra fecha o quita algún filtro.",
        ),
      ).toBeInTheDocument();
      expect(empty.querySelector("svg")).toHaveClass("lucide-search-x");
      expect(empty.querySelector("svg")?.parentElement).toHaveClass(
        "size-13",
        "rounded-full",
        "bg-surface-hover",
      );
      expect(empty).toHaveClass("max-md:min-h-[380px]", "max-md:p-6", "bg-surface-2");
      expect(screen.getByText("0 elementos · últimos 7 días")).toBeInTheDocument();

      await user.click(within(empty).getByRole("button", { name: "Limpiar filtros" }));

      expect(window.location.search).toBe("");
      expect(await screen.findAllByRole("article")).toHaveLength(1);
    });

    it("keeps the text with the date and no icon at 768 px and above", async () => {
      window.history.replaceState(null, "", "/?hits_only=true");
      setUp({ items: () => radarPage([], null, 0) }, 1024);

      const empty = element((await screen.findByText("Nada con estos filtros")).closest("section"));

      expect(
        within(empty).getByText(
          "Ningún elemento de los últimos 7 días pegó (≥ 3×) con los filtros actuales. Prueba otra fecha o quita algún filtro.",
        ),
      ).toBeInTheDocument();
      expect(empty.querySelector("svg")).toBeNull();
    });

    describe("with no captures", () => {
      function setUpNever() {
        return setUp({
          items: () => radarPage([], null, 0),
          sources: () => NEVER_RUN,
        });
      }

      it("has the compact strip over the list, saying how many sources there are", async () => {
        setUpNever();

        const strip = await screen.findByText("Sin capturas todavía");

        expect(strip.parentElement?.parentElement).toHaveClass(
          "rounded-full",
          "border-border",
          "bg-surface",
        );
        expect(screen.getByText("22 fuentes configuradas")).toBeInTheDocument();
        expect(strip.parentElement?.parentElement?.querySelector("svg")).toHaveClass("lucide-rss");
        expect(screen.getByText("0 elementos")).toBeInTheDocument();
      });

      it("has the state with the radar icon and the two ways forward", async () => {
        setUpNever();

        const empty = (await screen.findByText("Todavía no hay capturas")).closest("section");

        expect(empty?.querySelector("svg")).toHaveClass("lucide-radar");
        expect(
          within(element(empty)).getByText(
            "Las fuentes corren una vez al día. Cuando termine la primera corrida, lo capturado aparecerá aquí.",
          ),
        ).toBeInTheDocument();
        const [secondary, primary] = within(element(empty)).getAllByRole("button");
        expect(secondary).toHaveTextContent("Ver fuentes");
        expect(primary).toHaveTextContent("Capturar link");
        expect(primary).toHaveClass("bg-action", "text-action-fg");
        expect(secondary).not.toHaveClass("bg-action");
      });

      it("goes to Fuentes with Ver fuentes and with the Ver of the strip", async () => {
        setUpNever();
        const user = userEvent.setup();
        const empty = (await screen.findByText("Todavía no hay capturas")).closest("section");

        await user.click(within(element(empty)).getByRole("button", { name: "Ver fuentes" }));
        expect(window.location.search).toBe("?seccion=fuentes");

        await user.click(screen.getByRole("tab", { name: /^Nuevos/ }));
        await screen.findByText("Sin capturas todavía");
        await user.click(button("Ver"));
        expect(window.location.search).toBe("?seccion=fuentes");
      });

      it("opens the capture sheet with Capturar link", async () => {
        setUpNever();
        const user = userEvent.setup();
        const empty = (await screen.findByText("Todavía no hay capturas")).closest("section");

        await user.click(within(element(empty)).getByRole("button", { name: "Capturar link" }));

        expect(screen.getByRole("dialog", { name: "Capturar link" })).toBeInTheDocument();
      });

      it("has no actions at 768 px and above, as before", async () => {
        setUp({ items: () => radarPage([], null, 0), sources: () => NEVER_RUN }, 1024);

        const empty = (await screen.findByText("Todavía no hay capturas")).closest("section");

        expect(within(element(empty)).queryByRole("button")).not.toBeInTheDocument();
        expect(
          within(element(empty)).getByText(/Cuando la primera corrida termine/),
        ).toBeInTheDocument();
      });
    });
  });

  describe("the API does not answer", () => {
    function setUpFailing() {
      return setUp({ items: () => jsonResponse({ error_code: "internal_error" }, 500) });
    }

    it("shows the cloud-off icon, the text of the design and Reintentar, with — as the count", async () => {
      setUpFailing();

      const error = await screen.findByRole("alert");

      expect(within(error).getByText("No se pudo cargar el radar")).toBeInTheDocument();
      expect(
        within(error).getByText(
          "La API no respondió. Revisa que el servicio esté arriba y vuelve a intentar.",
        ),
      ).toBeInTheDocument();
      expect(error.querySelector("svg")).toHaveClass("lucide-cloud-off");
      expect(error.querySelector("svg")?.parentElement).toHaveClass(
        "bg-danger-soft",
        "text-danger",
      );
      expect(error).toHaveClass("border-danger");
      expect(screen.getByText("—", { selector: "p" })).toBeInTheDocument();
    });

    it("asks again with Reintentar", async () => {
      let fail = true;
      setUp({
        items: () =>
          fail
            ? jsonResponse({ error_code: "internal_error" }, 500)
            : radarPage([radarItem()], null, 1),
      });
      const user = userEvent.setup();
      const error = await screen.findByRole("alert");
      fail = false;

      await user.click(within(error).getByRole("button", { name: "Reintentar" }));

      expect(await screen.findByRole("article")).toBeInTheDocument();
    });
  });

  describe("the strip of sources", () => {
    it("says which source failed, why and when, in two lines, and goes to Fuentes with Ver", async () => {
      setUp({ sources: () => [manualSource(), radarSource({ last_run_at: at(7, 2) }), FAILING] });
      const user = userEvent.setup();

      const title = await screen.findByText("1 fuente con error");

      const strip = element(title.parentElement?.parentElement);
      expect(strip).toHaveClass("rounded-full", "border-warning", "bg-warning-soft");
      expect(strip.querySelector("svg")).toHaveClass("lucide-triangle-alert", "text-warning");
      expect(
        within(strip).getByText("Feed Ejemplo Tech · fetch_timeout · hace 3 h"),
      ).toBeInTheDocument();
      expect(within(strip).queryByText(/Última captura/)).not.toBeInTheDocument();
      expect(within(strip).getByRole("button", { name: "Ver" })).toHaveClass("text-signal");

      await user.click(within(strip).getByRole("button", { name: "Ver" }));

      expect(window.location.search).toBe("?seccion=fuentes");
    });

    it("is not drawn when every source is fine", async () => {
      setUp({});
      await screen.findByRole("article");

      expect(screen.queryByRole("button", { name: "Ver" })).not.toBeInTheDocument();
    });

    it("keeps the wide strip at 768 px and above", async () => {
      setUp(
        { sources: () => [manualSource(), radarSource({ last_run_at: at(7, 2) }), FAILING] },
        1024,
      );

      expect(await screen.findByRole("button", { name: "Ver fuentes" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Ver" })).not.toBeInTheDocument();
    });
  });

  describe("Fuentes", () => {
    beforeEach(() => {
      window.history.replaceState(null, "", "/?seccion=fuentes");
    });

    it("says how many sources there are, how many failed and the last run, in one line", async () => {
      setUp({ sources: () => sources(9, 11, 2) });

      expect(
        await screen.findByText("22 fuentes · 1 con error · última corrida hoy 07:02"),
      ).toBeInTheDocument();
    });

    it("has the chips Todas and Con error, and Con error leaves only the failed source", async () => {
      setUp({ sources: () => sources(9, 11, 2) });
      const user = userEvent.setup();
      await screen.findByText(/^22 fuentes/);

      expect(button("Todas · 22")).toHaveAttribute("aria-pressed", "true");
      expect(button("Con error · 1")).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByRole("region", { name: "YouTube" })).toBeInTheDocument();

      await user.click(button("Con error · 1"));

      expect(button("Con error · 1")).toHaveAttribute("aria-pressed", "true");
      expect(button("Todas · 22")).toHaveAttribute("aria-pressed", "false");
      expect(screen.queryByRole("region", { name: "YouTube" })).not.toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "Tendencias" })).not.toBeInTheDocument();
      expect(screen.getByRole("region", { name: "RSS" })).toBeInTheDocument();

      await user.click(button("Todas · 22"));
      expect(screen.getByRole("region", { name: "YouTube" })).toBeInTheDocument();
    });

    it("has a card for the source that failed, with its code and when, and no message", async () => {
      setUp({ sources: () => sources(2, 3, 1) });

      const card = element(
        (await screen.findByRole("heading", { name: "Feed Ejemplo Tech" })).closest("article"),
      );

      expect(card).toHaveClass("border-danger", "bg-surface", "rounded-[20px]");
      expect(within(card).getByRole("img", { name: "Web" })).toBeInTheDocument();
      expect(within(card).getByText("tech.example.com · Web · EE. UU.")).toBeInTheDocument();
      expect(within(card).getByText("Error")).toHaveClass("border-danger", "text-danger");
      expect(within(card).getByText("fetch_timeout")).toHaveClass("font-mono", "text-danger");
      expect(within(card).getByText("hoy 07:00")).toBeInTheDocument();
      expect(within(card).queryByText(/El feed no respondió/)).not.toBeInTheDocument();
      expect(within(card).queryByRole("button")).not.toBeInTheDocument();
    });

    it("has a card for each kind, with its count and a row for each source", async () => {
      setUp({ sources: () => sources(3, 2, 1) });

      const youtube = await screen.findByRole("region", { name: "YouTube" });

      expect(within(youtube).getByText("YOUTUBE")).toBeInTheDocument();
      expect(within(youtube).getByText("3")).toHaveClass("font-mono");
      const rows = within(youtube).getAllByRole("listitem");
      expect(rows).toHaveLength(3);
      expect(within(element(rows[0])).getByText("Canal Ejemplo 1")).toBeInTheDocument();
      expect(within(element(rows[0])).getByText("@canal1 · YouTube · EE. UU.")).toBeInTheDocument();
      expect(within(element(rows[0])).getByText("hoy 07:02")).toBeInTheDocument();
      expect(within(youtube).getByRole("list")).toHaveClass(
        "divide-y",
        "rounded-[20px]",
        "bg-surface",
      );
    });

    it("marks each row by its status: a green dot, a red one with its code and a grey one that never ran", async () => {
      setUp({ sources: () => sources(1, 2, 1) });

      const rss = await screen.findByRole("region", { name: "RSS" });
      const trends = screen.getByRole("region", { name: "Tendencias" });
      const [ok, failing] = within(rss).getAllByRole("listitem");

      expect(ok?.querySelector("[data-status]")).toHaveClass("bg-success", "size-2");
      expect(failing?.querySelector("[data-status]")).toHaveClass("bg-danger");
      expect(within(element(failing)).getByText("fetch_timeout")).toHaveClass(
        "font-mono",
        "text-danger",
      );
      const never = within(trends).getByRole("listitem");
      expect(never.querySelector("[data-status]")).toHaveClass("bg-text-subtle");
      expect(within(never).getByText("sin corrida todavía")).toHaveClass("font-sans");
    });

    it("shows a dash in the row of a source that failed without an error code", async () => {
      setUp({ sources: () => [manualSource(), { ...FAILING, error_code: null }] });

      const rss = await screen.findByRole("region", { name: "RSS" });
      const row = within(rss).getByRole("listitem");

      expect(within(row).getByText("—")).toHaveClass("font-mono", "text-danger");
    });

    it("shows five sources of a group and the rest with Mostrar N más, as the desktop does", async () => {
      setUp({ sources: () => sources(9, 3, 1) });
      const user = userEvent.setup();
      const youtube = await screen.findByRole("region", { name: "YouTube" });
      expect(within(youtube).getAllByRole("listitem")).toHaveLength(5);

      await user.click(within(youtube).getByRole("button", { name: "Mostrar 4 más de YouTube" }));

      expect(within(youtube).getAllByRole("listitem")).toHaveLength(9);
      expect(within(youtube).queryByRole("button")).not.toBeInTheDocument();
    });

    it("does not list the manual source", async () => {
      setUp({ sources: () => sources(1, 2, 1) });

      await screen.findByText(/^4 fuentes/);

      expect(screen.queryByText("Manual capture")).not.toBeInTheDocument();
    });

    it("shows the cards of the loading state while the sources load", () => {
      setUp({ sources: () => new Promise<never>(() => undefined) });

      const loading = screen.getAllByRole("status").find((item) => item.getAttribute("aria-busy"));
      expect(element(loading).querySelectorAll('[data-part="skeleton"]')).toHaveLength(3);
      expect(element(loading).querySelector('[data-part="skeleton"]')).toHaveClass("p-4");
    });

    it("says the configuration cannot be read, with the code and the other one it may be", async () => {
      setUp({ sources: () => jsonResponse({ error_code: "sources_missing" }, 500) });

      const error = await screen.findByRole("alert");

      expect(
        within(error).getByText("No se pudo leer la configuración de fuentes"),
      ).toBeInTheDocument();
      expect(
        within(error).getByText(
          "El archivo de fuentes falta o no es válido. El radar no puede capturar hasta que se corrija.",
        ),
      ).toBeInTheDocument();
      expect(within(error).getByText("sources_missing")).toHaveClass(
        "font-mono",
        "text-xs",
        "text-danger",
      );
      expect(within(error).getByText("o sources_invalid si el archivo tiene errores")).toHaveClass(
        "text-xs",
        "text-text-subtle",
      );
      expect(error.querySelector("svg")).toHaveClass("lucide-triangle-alert");
      expect(within(error).getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    });

    it("shows only the code when the file is not valid", async () => {
      setUp({ sources: () => jsonResponse({ error_code: "sources_invalid" }, 500) });

      const error = await screen.findByRole("alert");

      expect(within(error).getByText("sources_invalid")).toBeInTheDocument();
      expect(within(error).queryByText(/o sources_invalid/)).not.toBeInTheDocument();
    });

    it("says the sources cannot be loaded, with the cloud-off icon, when the API fails", async () => {
      setUp({ sources: () => jsonResponse({ error_code: "internal_error" }, 500) });

      const error = await screen.findByRole("alert");

      expect(within(error).getByText("No se pudieron cargar las fuentes")).toBeInTheDocument();
      expect(error.querySelector("svg")).toHaveClass("lucide-cloud-off");
    });

    it("keeps the table of the desktop at 768 px and above", async () => {
      setUp({ sources: () => sources(3, 2, 1) }, 1024);

      expect(await screen.findAllByRole("columnheader", { name: "FUENTE" })).not.toHaveLength(0);
      expect(screen.queryByRole("button", { name: "Todas · 6" })).not.toBeInTheDocument();
    });
  });
});
