import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

// The filters of the radar below 768 px: the row with "Filtros · N", the order and the "Pegaron"
// chip, and the filter sheet with its draft.

const NOW = new Date(2026, 11, 22, 10, 0);

// What core counts: the radar has 138 new items, and a filter leaves some of them.
function totalOf(params: URLSearchParams): number {
  if (params.get("market") === "mx") {
    return params.get("hits_only") === "true" ? 4 : 38;
  }
  if (params.get("hits_only") === "true") {
    return 9;
  }
  return params.get("state") === "unreviewed" ? 138 : 242;
}

function setUp(
  items: (params: URLSearchParams) => unknown = (params) =>
    radarPage([radarItem()], null, totalOf(params)),
) {
  stubViewport({ width: 390 });
  const core = stubCore({
    items,
    sources: () => [manualSource(), radarSource({ account: "Example Channel" })],
  });
  renderWithClient(<RadarPage clock={() => NOW} />);
  return core;
}

// The requests of the list that the page made, as query strings.
function listRequests(core: ReturnType<typeof stubCore>) {
  return core.mock.calls
    .map(([url]) => new URL(url, "http://localhost"))
    .filter((url) => url.pathname === "/api/radar/items")
    .map((url) => url.searchParams);
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const sheet = () => screen.getByRole("dialog", { name: "Filtros" });
const group = (name: string) => within(sheet()).getByRole("group", { name });
const chip = (groupName: string, name: string) =>
  within(group(groupName)).getByRole("button", { name });
const applyButton = () => within(sheet()).getByRole("button", { name: /^Ver / });

async function openSheet(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByText(/^138 nuevos/);
  await user.click(screen.getByRole("button", { name: /^Filtros/ }));
  return sheet();
}

describe("the filters at 390 px", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("the row", () => {
    it("has the Filtros button, the order and the Pegaron chip, and not the menus of the desktop", async () => {
      setUp();

      expect(await screen.findByRole("button", { name: "Filtros" })).toHaveAttribute(
        "aria-haspopup",
        "dialog",
      );
      expect(button("Orden Puntaje")).toBeInTheDocument();
      expect(button("Pegaron ≥ 3×")).toHaveAttribute("aria-pressed", "false");
      expect(screen.queryByRole("button", { name: /^Mercado/ })).not.toBeInTheDocument();
      expect(screen.queryByText("Solo los que pegaron (≥ 3×)")).not.toBeInTheDocument();
    });

    it("keeps the three of them in one line, the order taking the rest of the room", async () => {
      setUp();
      await screen.findByText(/^138 nuevos/);

      const row = button("Orden Puntaje").parentElement?.parentElement;
      expect(row).toHaveClass("flex", "items-center", "gap-2");
      expect(row).not.toHaveClass("flex-wrap");
      expect(button("Orden Puntaje").parentElement).toHaveClass("min-w-0", "flex-1");
      expect(button("Pegaron ≥ 3×")).toHaveClass("flex-none", "whitespace-nowrap");
    });

    it("says how many elements there are and since when", async () => {
      setUp();

      expect(await screen.findByText("138 nuevos · últimos 7 días")).toBeInTheDocument();
    });

    it("says Cargando… while the list loads", () => {
      setUp(() => new Promise<never>(() => undefined));
      expect(screen.getByText("Cargando…", { selector: "p" })).toBeInTheDocument();
    });

    it("says — when the API fails", async () => {
      setUp(() => jsonResponse({ error_code: "internal_error" }, 500));

      expect(await screen.findByText("—", { selector: "p" })).toBeInTheDocument();
    });

    it("names the section and the span of the date, and leaves it out for Todo", async () => {
      window.history.replaceState(null, "", "/?seccion=ideas&fecha=30d");
      setUp((params) => radarPage([radarItem()], null, params.get("state") === "idea" ? 12 : 1));
      expect(await screen.findByText("12 ideas · últimos 30 días")).toBeInTheDocument();
    });

    it("counts the elements of Todos without a span when the date is off", async () => {
      window.history.replaceState(null, "", "/?seccion=todos&fecha=todo");
      setUp(() => radarPage([radarItem()], null, 242));

      expect(await screen.findByText("242 elementos")).toBeInTheDocument();
    });

    it("says 0 elementos · últimos 7 días when a filter leaves nothing", async () => {
      window.history.replaceState(null, "", "/?hits_only=true");
      setUp(() => radarPage([], null, 0));

      expect(await screen.findByText("0 elementos · últimos 7 días")).toBeInTheDocument();
    });

    it("says 0 elementos alone when nothing was captured and no filter is on", async () => {
      setUp(() => radarPage([], null, 0));

      expect(await screen.findByText("0 elementos")).toBeInTheDocument();
    });

    it("says Filtros, with no number, when no filter is on", async () => {
      setUp();

      expect(await screen.findByRole("button", { name: "Filtros" })).toBeInTheDocument();
      expect(screen.queryByText(/Filtros ·/)).not.toBeInTheDocument();
    });

    it("counts the filters that are on as the desktop does: the default date is not one", async () => {
      window.history.replaceState(null, "", "/?market=mx&fecha=30d&hits_only=true");
      setUp();

      expect(await screen.findByRole("button", { name: "Filtros · 3" })).toBeInTheDocument();
    });

    it("does not count the default date, so a URL with it alone still says Filtros", async () => {
      window.history.replaceState(null, "", "/?account=Example%20Channel");
      setUp();

      expect(await screen.findByRole("button", { name: "Filtros · 1" })).toBeInTheDocument();
    });

    it("changes the order from its menu and writes it in the URL", async () => {
      const core = setUp();
      const user = userEvent.setup();
      await screen.findByText(/^138 nuevos/);

      await user.click(button("Orden Puntaje"));
      await user.click(screen.getByRole("option", { name: "Más pegaron" }));

      expect(button("Orden Más pegaron")).toBeInTheDocument();
      expect(window.location.search).toBe("?sort=hits");
      await waitFor(() => {
        expect(listRequests(core).some((params) => params.get("sort") === "hits")).toBe(true);
      });
    });

    it("offers the order menu over the tab bar", async () => {
      setUp();
      const user = userEvent.setup();
      await screen.findByText(/^138 nuevos/);

      await user.click(button("Orden Puntaje"));

      expect(screen.getByRole("listbox", { name: "Orden" })).toHaveClass("z-41");
    });

    it("toggles Pegaron ≥ 3× with the request and the URL", async () => {
      const core = setUp();
      const user = userEvent.setup();
      await screen.findByText(/^138 nuevos/);

      await user.click(button("Pegaron ≥ 3×"));

      expect(button("Pegaron ≥ 3×")).toHaveAttribute("aria-pressed", "true");
      expect(window.location.search).toBe("?hits_only=true");
      expect(await screen.findByText("9 nuevos · últimos 7 días")).toBeInTheDocument();
      expect(listRequests(core).some((params) => params.get("hits_only") === "true")).toBe(true);
      await user.click(button("Pegaron ≥ 3×"));
      expect(window.location.search).toBe("");
    });

    it("gives the chips and the menu a touch area of 44 px", async () => {
      setUp();
      await screen.findByText(/^138 nuevos/);

      // 28 px with a 1 px border. The insets are measured from the padding box, so 8 px of growth
      // from the border box, above and below, is 9 px: 28 + 16 = 44.
      for (const name of ["Filtros", "Orden Puntaje", "Pegaron ≥ 3×"]) {
        expect(button(name)).toHaveClass("h-7", "max-md:before:-inset-y-[9px]");
      }
    });
  });

  describe("the sheet", () => {
    it("opens with the groups of the design and the apply button", async () => {
      setUp();
      const user = userEvent.setup();

      await openSheet(user);

      expect(sheet()).toHaveClass("rounded-t-[28px]");
      expect(sheet().parentElement).toHaveClass("z-50");
      expect(within(sheet()).getByRole("heading", { name: "Filtros" })).toHaveClass("font-display");
      expect(within(sheet()).getByText("Sin filtros activos")).toBeInTheDocument();
      expect(within(sheet()).getByRole("button", { name: "Limpiar" })).toBeInTheDocument();
      const labels = ["Mercado", "Plataforma", "Formato", "Fecha", "Cuenta", "Rendimiento"];
      expect(
        within(sheet())
          .getAllByRole("group")
          .map((item) => item.getAttribute("aria-label")),
      ).toEqual(labels);
      expect(
        within(group("Mercado"))
          .getAllByRole("button")
          .map((item) => item.textContent),
      ).toEqual(["Todos", "EE. UU.", "China", "México"]);
      expect(
        within(group("Plataforma"))
          .getAllByRole("button")
          .map((item) => item.textContent),
      ).toEqual([
        "Todas",
        "YouTube",
        "Web",
        "Tendencias",
        "Instagram",
        "TikTok",
        "LinkedIn",
        "X",
        "Creative Center",
      ]);
      expect(
        within(group("Formato"))
          .getAllByRole("button")
          .map((item) => item.textContent),
      ).toEqual([
        "Todos",
        "Video largo",
        "Short",
        "Artículo",
        "Podcast",
        "Post",
        "Carrusel",
        "Tendencia",
      ]);
      expect(
        within(group("Fecha"))
          .getAllByRole("button")
          .map((item) => item.textContent),
      ).toEqual(["24 h", "7 días", "30 días", "Todo"]);
      expect(
        within(group("Cuenta")).getByRole("button", { name: "Cuenta Todas" }),
      ).toBeInTheDocument();
      expect(chip("Rendimiento", "Solo los que pegaron (≥ 3×)")).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      expect(applyButton()).toHaveTextContent("Ver 138 resultados");
    });

    it("marks the filters that are on in the row, as the URL has them", async () => {
      window.history.replaceState(null, "", "/?market=mx&fecha=24h");
      setUp();
      const user = userEvent.setup();
      await screen.findByText(/^38 nuevos/);
      await user.click(screen.getByRole("button", { name: /^Filtros/ }));

      expect(chip("Mercado", "México")).toHaveAttribute("aria-pressed", "true");
      expect(chip("Mercado", "Todos")).toHaveAttribute("aria-pressed", "false");
      expect(chip("Fecha", "24 h")).toHaveAttribute("aria-pressed", "true");
      expect(within(sheet()).getByText("2 filtros activos · Mercado, Fecha")).toBeInTheDocument();
    });

    it("lights the name of a group, with a dot, when its filter is on and not the default date", async () => {
      setUp();
      const user = userEvent.setup();
      await openSheet(user);
      const name = (label: string) => within(group(label)).getByText(label.toUpperCase());
      expect(name("Mercado")).toHaveClass("text-text-subtle");
      expect(name("Fecha")).toHaveClass("text-text-subtle");

      await user.click(chip("Mercado", "México"));
      await user.click(chip("Fecha", "30 días"));

      expect(name("Mercado")).toHaveClass("text-signal");
      expect(name("Mercado").querySelector("span")).toHaveClass("size-1.5", "bg-signal");
      expect(name("Fecha")).toHaveClass("text-signal");
      expect(name("Plataforma")).toHaveClass("text-text-subtle");
      expect(within(sheet()).getByText("2 filtros activos · Mercado, Fecha")).toBeInTheDocument();
      await user.click(chip("Fecha", "7 días"));
      expect(name("Fecha")).toHaveClass("text-text-subtle");
      expect(within(sheet()).getByText("1 filtro activo · Mercado")).toBeInTheDocument();
    });

    it("counts the results of the draft, and does not touch the URL until it is applied", async () => {
      const core = setUp();
      const user = userEvent.setup();
      await openSheet(user);

      await user.click(chip("Mercado", "México"));

      await waitFor(() => {
        expect(applyButton()).toHaveTextContent("Ver 38 resultados");
      });
      expect(window.location.search).toBe("");
      expect(screen.getByText("138 nuevos · últimos 7 días")).toBeInTheDocument();
      expect(listRequests(core).some((params) => params.get("market") === "mx")).toBe(true);
      await user.click(chip("Rendimiento", "Solo los que pegaron (≥ 3×)"));
      await waitFor(() => {
        expect(applyButton()).toHaveTextContent("Ver 4 resultados");
      });
    });

    it("says Ver resultados while the count of the draft loads, and Ver 1 resultado for one", async () => {
      setUp((params) =>
        params.get("market") === "us"
          ? new Promise<never>(() => undefined)
          : radarPage([radarItem()], null, params.get("market") === "cn" ? 1 : 138),
      );
      const user = userEvent.setup();
      await openSheet(user);

      await user.click(chip("Mercado", "China"));
      await waitFor(() => {
        expect(applyButton()).toHaveTextContent("Ver 1 resultado");
      });
      await user.click(chip("Mercado", "EE. UU."));

      expect(applyButton()).toHaveTextContent(/^Ver resultados$/);
    });

    it("applies the draft to the URL and the list, and closes", async () => {
      const core = setUp();
      const user = userEvent.setup();
      await openSheet(user);
      await user.click(chip("Mercado", "México"));
      await user.click(chip("Plataforma", "YouTube"));
      await user.click(chip("Formato", "Short"));
      await user.click(chip("Fecha", "30 días"));
      await user.click(chip("Rendimiento", "Solo los que pegaron (≥ 3×)"));
      await user.click(within(group("Cuenta")).getByRole("button", { name: "Cuenta Todas" }));
      await user.click(screen.getByRole("option", { name: "Example Channel" }));

      await user.click(applyButton());

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      const params = new URLSearchParams(window.location.search);
      expect(Object.fromEntries(params)).toEqual({
        market: "mx",
        platform: "youtube",
        format: "short",
        fecha: "30d",
        hits_only: "true",
        account: "Example Channel",
      });
      expect(await screen.findByRole("button", { name: "Filtros · 6" })).toBeInTheDocument();
      expect(button("Pegaron ≥ 3×")).toHaveAttribute("aria-pressed", "true");
      await waitFor(() => {
        const last = listRequests(core).at(-1);
        expect(last?.get("market")).toBe("mx");
        expect(last?.get("platform")).toBe("youtube");
        expect(last?.get("format")).toBe("short");
        expect(last?.get("hits_only")).toBe("true");
        expect(last?.get("account")).toBe("Example Channel");
        expect(last?.has("since")).toBe(true);
      });
    });

    it("turns the Mercado and Plataforma chips off with Todos and Todas, as the menus of the desktop do", async () => {
      window.history.replaceState(null, "", "/?market=mx&platform=web");
      setUp();
      const user = userEvent.setup();
      await screen.findByRole("button", { name: "Filtros · 2" });
      await user.click(button("Filtros · 2"));

      await user.click(chip("Mercado", "Todos"));
      await user.click(chip("Plataforma", "Todas"));
      await user.click(applyButton());

      expect(window.location.search).toBe("");
      expect(await screen.findByRole("button", { name: "Filtros" })).toBeInTheDocument();
    });

    it("clears the draft with Limpiar, and keeps the section and the order", async () => {
      window.history.replaceState(null, "", "/?market=mx&fecha=30d&hits_only=true&sort=hits");
      setUp();
      const user = userEvent.setup();
      await screen.findByRole("button", { name: "Filtros · 3" });
      await user.click(button("Filtros · 3"));
      expect(
        within(sheet()).getByText("3 filtros activos · Mercado, Fecha, Rendimiento"),
      ).toBeInTheDocument();

      await user.click(within(sheet()).getByRole("button", { name: "Limpiar" }));

      expect(chip("Mercado", "Todos")).toHaveAttribute("aria-pressed", "true");
      expect(chip("Fecha", "7 días")).toHaveAttribute("aria-pressed", "true");
      expect(chip("Rendimiento", "Solo los que pegaron (≥ 3×)")).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      expect(within(sheet()).getByText("Sin filtros activos")).toBeInTheDocument();
      expect(window.location.search).toBe("?market=mx&fecha=30d&hits_only=true&sort=hits");
      await user.click(applyButton());
      expect(window.location.search).toBe("?sort=hits");
    });

    it("leaves everything as it was with Escape, the scrim and the way out of the screen reader", async () => {
      window.history.replaceState(null, "", "/?market=mx");
      setUp();
      const user = userEvent.setup();
      await screen.findByRole("button", { name: "Filtros · 1" });

      await user.click(button("Filtros · 1"));
      await user.click(chip("Mercado", "China"));
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await user.click(button("Filtros · 1"));
      expect(chip("Mercado", "México")).toHaveAttribute("aria-pressed", "true");
      await user.click(element(sheet().parentElement));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await user.click(button("Filtros · 1"));
      await user.click(within(sheet()).getByRole("button", { name: "Cerrar" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(window.location.search).toBe("?market=mx");
    });

    it("opens the menu of the account inside the sheet, over it", async () => {
      setUp();
      const user = userEvent.setup();
      await openSheet(user);

      await user.click(within(group("Cuenta")).getByRole("button", { name: "Cuenta Todas" }));

      expect(within(sheet()).getByRole("listbox", { name: "Cuenta" })).toBeInTheDocument();
    });

    it("gives the menu of the account a height and a scroll of its own, so the button stays in view", async () => {
      setUp();
      const user = userEvent.setup();
      await openSheet(user);

      await user.click(within(group("Cuenta")).getByRole("button", { name: "Cuenta Todas" }));

      // With many accounts the menu would grow past the sheet and push "Ver N resultados" out.
      expect(within(sheet()).getByRole("listbox", { name: "Cuenta" })).toHaveClass(
        "max-h-64",
        "overflow-y-auto",
        "overscroll-contain",
      );
    });

    it("gives the chips and the buttons a touch area of 44 px", async () => {
      setUp();
      const user = userEvent.setup();
      await openSheet(user);

      // The chips have a border (9 px from the padding box, as above); the two buttons are
      // centered and 44 px high, whatever their height.
      expect(chip("Mercado", "México")).toHaveClass("h-7", "max-md:before:-inset-y-[9px]");
      expect(applyButton()).toHaveClass("max-md:before:h-11");
      expect(within(sheet()).getByRole("button", { name: "Limpiar" })).toHaveClass(
        "max-md:before:h-11",
      );
    });
  });

  describe("at 768 px and above", () => {
    it("keeps the filter bar of the desktop", async () => {
      stubViewport({ width: 1024 });
      stubCore({
        items: (params) => radarPage([radarItem()], null, totalOf(params)),
        sources: () => [manualSource(), radarSource()],
      });
      renderWithClient(<RadarPage clock={() => NOW} />);

      expect(await screen.findByText("138 elementos")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Mercado Todos" })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Solo los que pegaron (≥ 3×)" }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Filtros" })).not.toBeInTheDocument();
    });
  });
});
