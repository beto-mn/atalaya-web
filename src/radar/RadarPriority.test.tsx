import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RadarItem } from "../api/radar";
import { RadarPage } from "./RadarPage";
import { manualSource, radarItem, radarPage, radarSource, stubCore } from "./testData";
import { renderWithClient } from "./testRender";

const NOW = new Date(2026, 11, 22, 10, 0);

// Items as core produces them with the priority of core's formula: one decimal, the score of an
// item with no performance data at most 50, and `null` for all of it while the judgment is
// pending. `pillar` and `priority_reason` are `null` until core fills them.
function ranked(overrides: Partial<RadarItem>): RadarItem {
  return radarItem({ relevance: 0.8, ...overrides });
}
const OK = ranked({
  id: "00000000000000000000000000000001",
  title: "Ranked ok",
  priority_score: 30.4,
  priority_status: "ok",
  pillar: "Recetas rápidas",
  priority_reason: "A dinner recipe that takes ten minutes.",
});
const NO_DATA = ranked({
  id: "00000000000000000000000000000002",
  title: "Ranked with no performance data",
  priority_score: 20.0,
  priority_status: "no_performance_data",
  outlier_ratio: null,
  pillar: "Viajes en tren",
  priority_reason: "A night route between two cities.",
});
const OK_WITHOUT_TEXT = ranked({
  id: "00000000000000000000000000000003",
  title: "Ranked with no pillar",
  priority_score: 15.2,
  priority_status: "ok",
  pillar: null,
  priority_reason: null,
});
const PENDING = radarItem({
  id: "00000000000000000000000000000004",
  title: "Pending judgment",
});

// Core orders `priority` from the highest score down and leaves the pending ones last; `recent`
// is by date, so here the pending one comes first. The client never sorts.
const BY_PRIORITY = [OK, NO_DATA, OK_WITHOUT_TEXT, PENDING];
const BY_RECENT = [PENDING, OK_WITHOUT_TEXT, OK, NO_DATA];
const SORTED: Record<string, RadarItem[]> = {
  priority: BY_PRIORITY,
  recent: BY_RECENT,
  hits: [NO_DATA, OK, PENDING, OK_WITHOUT_TEXT],
};

// The ranked items live in Nuevos, and in the other sections too, with their scores: core sends
// the priority of every item, so a section that does not show it must not.
function stubRadar() {
  return stubCore({
    items: (params) => {
      const sorted = SORTED[params.get("sort") ?? "recent"] ?? BY_RECENT;
      const state = params.get("state");
      const items = sorted.map((item) => ({
        ...item,
        state: state === "unreviewed" ? "unreviewed" : (state ?? "idea"),
      }));
      return radarPage(items as RadarItem[], null, items.length);
    },
    sources: () => [manualSource(), radarSource()],
  });
}

function itemRequests(fetchMock: ReturnType<typeof stubCore>) {
  return fetchMock.mock.calls
    .map(([url]) => new URL(url, "http://localhost"))
    .filter((url) => url.pathname === "/api/radar/items")
    .map((url) => url.searchParams);
}

const titles = () =>
  screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
const rows = () => screen.getAllByRole("article");
function rowAt(index: number) {
  const row = rows()[index];
  if (row === undefined) {
    throw new Error(`The list has no row ${String(index)}`);
  }
  return within(row);
}
const order = () => screen.getByRole("button", { name: /^Orden / });

function renderPage() {
  return renderWithClient(<RadarPage clock={() => NOW} />);
}

describe("the priority in the radar", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe("Nuevos by priority", () => {
    it("opens ordered by priority: asks core for sort=priority and lists in the order core gives", async () => {
      const fetchMock = stubRadar();
      renderPage();

      await screen.findAllByRole("article");

      expect(order()).toHaveAccessibleName("Orden Puntaje");
      expect(window.location.search).toBe("");
      expect(
        itemRequests(fetchMock)
          .filter((params) => params.get("state") === "unreviewed")
          .every((params) => params.get("sort") === "priority"),
      ).toBe(true);
      expect(titles()).toEqual([
        "Ranked ok",
        "Ranked with no performance data",
        "Ranked with no pillar",
        "Pending judgment",
      ]);
    });

    it("shows the ring, the pillar and the reason of each item, and the pending ones last", async () => {
      stubRadar();
      renderPage();
      await screen.findAllByRole("article");

      const [ok, noData, bare, pending] = rows().map((row) => within(row));
      expect(ok?.getByRole("img", { name: "Prioridad 30" })).toBeInTheDocument();
      expect(ok?.getByText("prioridad")).toBeInTheDocument();
      expect(ok?.getByText("✦ Recetas rápidas")).toBeInTheDocument();
      expect(ok?.getByText("A dinner recipe that takes ten minutes.")).toBeInTheDocument();

      expect(
        noData?.getByRole("img", { name: "Prioridad 20, sin datos de desempeño" }),
      ).toBeInTheDocument();
      expect(noData?.getByText("sin datos de desempeño")).toBeInTheDocument();
      expect(noData?.getByText("✦ Viajes en tren")).toBeInTheDocument();

      // Judged, with the pillar and the reason still null: no chip, no reason, the help stays.
      expect(bare?.getByRole("img", { name: "Prioridad 15" })).toBeInTheDocument();
      expect(bare?.queryByText(/✦/)).not.toBeInTheDocument();
      expect(bare?.getByRole("button", { name: "Cómo leer el puntaje" })).toBeInTheDocument();

      expect(
        pending?.getByRole("img", { name: "Prioridad pendiente de juicio" }),
      ).toBeInTheDocument();
      expect(pending?.getByText("—")).toBeInTheDocument();
      expect(
        pending?.getByText("El pilar y el motivo llegan cuando la IA lo revise."),
      ).toBeInTheDocument();
    });

    it("opens the help of a row and closes it with Escape", async () => {
      stubRadar();
      const user = userEvent.setup();
      renderPage();
      await screen.findAllByRole("article");

      await user.click(rowAt(0).getByRole("button", { name: "Cómo leer el puntaje" }));

      expect(
        screen.getByRole("region", { name: "Es una guía, no una predicción" }),
      ).toBeInTheDocument();
      await user.keyboard("{Escape}");
      expect(
        screen.queryByRole("region", { name: "Es una guía, no una predicción" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("the order menu", () => {
    async function openNuevos() {
      const fetchMock = stubRadar();
      const user = userEvent.setup();
      renderPage();
      await screen.findAllByRole("article");
      return { fetchMock, user };
    }

    it("offers Puntaje, Recientes and Más pegaron in Nuevos", async () => {
      const { user } = await openNuevos();

      await user.click(order());

      expect(
        within(screen.getByRole("listbox", { name: "Orden" }))
          .getAllByRole("option")
          .map((option) => option.textContent),
      ).toEqual(["Puntaje", "Recientes", "Más pegaron"]);
    });

    it("changes to Recientes: writes ?sort=recent, asks core with its default and follows its order", async () => {
      const { fetchMock, user } = await openNuevos();

      await user.click(order());
      await user.click(screen.getByRole("option", { name: "Recientes" }));

      expect(window.location.search).toBe("?sort=recent");
      expect(order()).toHaveAccessibleName("Orden Recientes");
      await waitFor(() => {
        expect(titles()[0]).toBe("Pending judgment");
      });
      expect(titles()).toEqual([
        "Pending judgment",
        "Ranked with no pillar",
        "Ranked ok",
        "Ranked with no performance data",
      ]);
      const unreviewed = itemRequests(fetchMock).filter(
        (params) => params.get("state") === "unreviewed",
      );
      expect(unreviewed.at(-1)?.has("sort")).toBe(false);
      // In Recientes the pending item is where its date puts it, with its ring on "—".
      expect(
        rowAt(0).getByRole("img", {
          name: "Prioridad pendiente de juicio",
        }),
      ).toBeInTheDocument();
    });

    it("changes to Más pegaron and back to Puntaje, which leaves the URL", async () => {
      const { user } = await openNuevos();

      await user.click(order());
      await user.click(screen.getByRole("option", { name: "Más pegaron" }));
      expect(window.location.search).toBe("?sort=hits");
      await waitFor(() => {
        expect(titles()[0]).toBe("Ranked with no performance data");
      });

      await user.click(order());
      await user.click(screen.getByRole("option", { name: "Puntaje" }));
      expect(window.location.search).toBe("");
      await waitFor(() => {
        expect(titles()[0]).toBe("Ranked ok");
      });
    });

    it("reads the order of Nuevos from the URL", async () => {
      window.history.replaceState(null, "", "/?sort=recent");
      const fetchMock = stubRadar();
      renderPage();

      await screen.findAllByRole("article");

      expect(order()).toHaveAccessibleName("Orden Recientes");
      // The list asks for core's default order (the count of Nuevos asks for its own default).
      expect(
        itemRequests(fetchMock).some(
          (params) => params.get("state") === "unreviewed" && !params.has("sort"),
        ),
      ).toBe(true);
      expect(titles()[0]).toBe("Pending judgment");
    });

    it.each([
      ["ideas", "?seccion=ideas", "idea"],
      ["descartados", "?seccion=descartados", "discarded"],
      ["todos", "?seccion=todos", undefined],
    ])("does not offer Puntaje in %s", async (_name, search, state) => {
      window.history.replaceState(null, "", `/${search}`);
      const fetchMock = stubRadar();
      const user = userEvent.setup();
      renderPage();
      await screen.findAllByRole("article");

      expect(order()).toHaveAccessibleName("Orden Recientes");
      await user.click(order());
      expect(
        within(screen.getByRole("listbox", { name: "Orden" }))
          .getAllByRole("option")
          .map((option) => option.textContent),
      ).toEqual(["Recientes", "Más pegaron"]);
      expect(
        itemRequests(fetchMock)
          .filter((params) => params.get("state") === (state ?? null))
          .every((params) => !params.has("sort")),
      ).toBe(true);
    });

    it("falls to Recientes when the URL asks for Puntaje outside Nuevos", async () => {
      window.history.replaceState(null, "", "/?seccion=ideas&sort=priority");
      stubRadar();
      renderPage();
      await screen.findAllByRole("article");

      expect(order()).toHaveAccessibleName("Orden Recientes");
    });
  });

  describe("only Nuevos shows the ring and the line", () => {
    it.each(["?seccion=ideas", "?seccion=descartados", "?seccion=todos"])(
      "%s lists the items as before: no ring, no line, no help",
      async (search) => {
        window.history.replaceState(null, "", `/${search}`);
        stubRadar();
        renderPage();
        await screen.findAllByRole("article");

        expect(screen.getAllByRole("article").length).toBeGreaterThan(0);
        expect(screen.queryByRole("img", { name: /^Prioridad/ })).not.toBeInTheDocument();
        expect(
          screen.queryByRole("button", { name: "Cómo leer el puntaje" }),
        ).not.toBeInTheDocument();
        expect(screen.queryByText("✦ Recetas rápidas")).not.toBeInTheDocument();
        expect(
          screen.queryByText("El pilar y el motivo llegan cuando la IA lo revise."),
        ).not.toBeInTheDocument();
      },
    );
  });

  describe("changing section", () => {
    async function inNuevos(search = "") {
      window.history.replaceState(null, "", `/${search}`);
      stubRadar();
      const user = userEvent.setup();
      renderPage();
      await screen.findAllByRole("article");
      return user;
    }
    const tab = (name: RegExp) => screen.getByRole("tab", { name });

    it("goes from Nuevos by priority to the default order of Ideas, writing only the section", async () => {
      const user = await inNuevos();

      await user.click(tab(/^Ideas/));

      expect(window.location.search).toBe("?seccion=ideas");
      expect(order()).toHaveAccessibleName("Orden Recientes");
    });

    it("keeps the order that was picked when the other section has it, and takes it back", async () => {
      const user = await inNuevos();
      await user.click(order());
      await user.click(screen.getByRole("option", { name: "Más pegaron" }));

      await user.click(tab(/^Ideas/));
      expect(window.location.search).toBe("?seccion=ideas&sort=hits");
      expect(order()).toHaveAccessibleName("Orden Más pegaron");

      await user.click(tab(/^Nuevos/));
      expect(window.location.search).toBe("?sort=hits");
      expect(order()).toHaveAccessibleName("Orden Más pegaron");
    });

    it("opens Nuevos by priority when the order of the other section is its default", async () => {
      const user = await inNuevos("?seccion=todos");
      expect(order()).toHaveAccessibleName("Orden Recientes");

      await user.click(tab(/^Nuevos/));

      expect(window.location.search).toBe("");
      expect(order()).toHaveAccessibleName("Orden Puntaje");
    });

    it("goes to Fuentes and back to Nuevos by priority", async () => {
      const user = await inNuevos();

      await user.click(tab(/^Fuentes/));
      expect(window.location.search).toBe("?seccion=fuentes");
      await user.click(tab(/^Nuevos/));

      expect(window.location.search).toBe("");
      expect(order()).toHaveAccessibleName("Orden Puntaje");
    });
  });
});
