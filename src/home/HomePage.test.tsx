import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RadarSummary } from "../api/radar";
import type { RadarFilters } from "../radar/filters";
import { jsonResponse, radarArticle, radarItem, radarSummary, stubCore } from "../radar/testData";
import { renderWithClient } from "../radar/testRender";
import { HomePage } from "./HomePage";

// A fixed clock. Its date is local, like the dates of the rows.
const NOW = new Date(2026, 11, 22, 10, 0);
const clock = () => NOW;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const daysBefore = (days: number) => new Date(NOW.getTime() - days * DAY_MS).toISOString();

// The summary of `radarSummary`, with the dates of its hits set from the clock of the test.
function summaryWith(overrides: Partial<RadarSummary> = {}): RadarSummary {
  const base = radarSummary();
  const [first, second] = base.top_hits;
  return {
    ...base,
    top_hits: [
      { ...radarItem({ ...first }), published_at: daysBefore(2) },
      { ...radarItem({ ...second }), published_at: daysBefore(1) },
    ],
    ...overrides,
  };
}

// The header of Inicio carries the API status, which asks `GET /api/health`.
const HEALTH_OK = { status: "ok", version: "0.1.0", database: "ok" };

function stubSummary(summary: () => unknown = () => summaryWith()) {
  return stubCore({ summary, health: () => HEALTH_OK });
}

// The requests of the summary among those the fetch mock got.
const summaryRequests = (fetchMock: ReturnType<typeof stubCore>) =>
  fetchMock.mock.calls.filter(([url]) => url === "/api/radar/summary");

function renderHome(onOpenRadar: (filters: RadarFilters) => void = vi.fn()) {
  renderWithClient(<HomePage clock={clock} onOpenRadar={onOpenRadar} />);
  return onOpenRadar;
}

const failingSources = (count: number): RadarSummary["sources"] => ({
  status: "ok",
  error_count: count,
  failing: [
    {
      id: "feed_broken",
      name: "Example Feed",
      error_code: "fetch_error",
      last_run_at: new Date(NOW.getTime() - 3 * HOUR_MS).toISOString(),
    },
    {
      id: "channel_broken",
      name: "Example Channel",
      error_code: "quota_exceeded",
      last_run_at: new Date(NOW.getTime() - HOUR_MS).toISOString(),
    },
  ].slice(0, count),
});

describe("HomePage", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("the header", () => {
    it("has the eyebrow with the day of the clock and the title Inicio", async () => {
      stubSummary();
      renderHome();

      expect(await screen.findByText("ATALAYA · MARTES 22 DIC")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 1, name: "Inicio" })).toBeInTheDocument();
    });

    it("has the API status and the theme toggle in the header, next to the title", async () => {
      stubSummary();
      renderHome();

      const header = screen.getByRole("banner");
      expect(within(header).getByRole("heading", { level: 1 })).toHaveTextContent("Inicio");
      expect(await within(header).findByText("API · ok")).toBeInTheDocument();
      expect(within(header).getByRole("button", { name: "Tema claro" })).toBeInTheDocument();
      expect(within(header).getByRole("button", { name: "Tema oscuro" })).toBeInTheDocument();
    });
  });

  describe("loading", () => {
    it("shows the skeleton with the header while the summary is on its way", () => {
      stubCore({ summary: () => new Promise<Response>(() => undefined), health: () => HEALTH_OK });
      renderHome();

      expect(screen.getByRole("status", { name: "" })).toHaveAttribute("aria-busy", "true");
      expect(screen.getByText("Cargando…")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 1, name: "Inicio" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Abrir radar" })).not.toBeInTheDocument();
    });
  });

  describe("error", () => {
    it("says the API did not answer and asks again with Reintentar", async () => {
      let answered = 0;
      const fetchMock = stubSummary(() => {
        answered += 1;
        return answered === 1 ? jsonResponse({ error_code: "internal_error" }, 500) : summaryWith();
      });
      renderHome();
      const user = userEvent.setup();

      const alert = await screen.findByRole("alert");
      expect(within(alert).getByText("No se pudo cargar el resumen")).toBeInTheDocument();
      expect(alert).toHaveClass("border-danger");
      expect(screen.queryByRole("button", { name: "Abrir radar" })).not.toBeInTheDocument();

      await user.click(within(alert).getByRole("button", { name: "Reintentar" }));

      expect(await screen.findByRole("button", { name: "Abrir radar" })).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(summaryRequests(fetchMock)).toHaveLength(2);
    });

    it("is an error too when core answers a body that is not the summary", async () => {
      stubSummary(() => ({ counts: { unreviewed: 1 } }));
      renderHome();

      expect(await screen.findByText("No se pudo cargar el resumen")).toBeInTheDocument();
    });
  });

  describe("empty", () => {
    const EMPTY = {
      counts: { unreviewed: 0, idea: 0, discarded: 0 },
      unreviewed_today: 0,
      hits_last_7_days: 0,
      latest_idea: null,
      top_hits: [],
    };

    it("says there are no captures yet when the three counts are 0", async () => {
      stubSummary(() => radarSummary(EMPTY));
      renderHome();

      expect(await screen.findByText("Todavía no hay capturas")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Abrir radar" })).not.toBeInTheDocument();
      expect(screen.queryByText("POR REVISAR")).not.toBeInTheDocument();
    });

    it("is not empty when only one of the counts is 0", async () => {
      stubSummary(() =>
        radarSummary({ ...EMPTY, counts: { unreviewed: 0, idea: 0, discarded: 1 } }),
      );
      renderHome();

      expect(await screen.findByRole("button", { name: "Abrir radar" })).toBeInTheDocument();
      expect(screen.queryByText("Todavía no hay capturas")).not.toBeInTheDocument();
    });

    it("still warns about the sources that failed", async () => {
      stubSummary(() => radarSummary({ ...EMPTY, sources: failingSources(1) }));
      renderHome();

      expect(await screen.findByText("Todavía no hay capturas")).toBeInTheDocument();
      expect(screen.getByRole("alert")).toHaveTextContent("1 fuente con error");
    });
  });

  describe("with data", () => {
    it("asks for the summary once and nothing else", async () => {
      const fetchMock = stubSummary();
      renderHome();

      await screen.findByRole("button", { name: "Abrir radar" });

      // The API status is the only other request, and it asks `/api/health`.
      expect(summaryRequests(fetchMock)).toEqual([["/api/radar/summary"]]);
      expect(fetchMock.mock.calls.filter(([url]) => url !== "/api/radar/summary")).toEqual([
        ["/api/health", expect.objectContaining({})],
      ]);
    });

    it("has the section header with Abrir radar", async () => {
      stubSummary();
      renderHome();

      expect(
        await screen.findByRole("heading", { level: 2, name: "Radar de contenido" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Abrir radar" })).toBeInTheDocument();
    });

    it("shows Por revisar with its count and how many arrived today", async () => {
      stubSummary();
      renderHome();

      const card = await screen.findByRole("region", { name: "Por revisar" });
      expect(within(card).getByText("138")).toBeInTheDocument();
      expect(within(card).getByText("24 llegaron hoy")).toHaveClass("text-signal");
      expect(within(card).getByRole("button", { name: "Revisar →" })).toBeInTheDocument();
    });

    it("says 1 llegó hoy for a single item", async () => {
      stubSummary(() => summaryWith({ unreviewed_today: 1 }));
      renderHome();

      expect(await screen.findByText("1 llegó hoy")).toBeInTheDocument();
    });

    it("shows Pegaron with its count, the threshold and the best ratio of the first hit", async () => {
      stubSummary();
      renderHome();

      const card = await screen.findByRole("region", { name: "Pegaron · 7 días" });
      expect(within(card).getByText("7")).toBeInTheDocument();
      expect(within(card).getByText("≥ 3.0× su promedio · mejor 6.1×")).toBeInTheDocument();
      expect(
        within(card).getByRole("button", { name: "Ver los que pegaron →" }),
      ).toBeInTheDocument();
    });

    it("leaves out the best ratio when there is no first hit", async () => {
      stubSummary(() => summaryWith({ hits_last_7_days: 0, top_hits: [] }));
      renderHome();

      expect(await screen.findByText("≥ 3.0× su promedio")).toBeInTheDocument();
    });

    it("leaves out the best ratio when the first hit has no ratio", async () => {
      stubSummary(() =>
        summaryWith({ top_hits: [radarItem({ outlier_ratio: null }), radarArticle()] }),
      );
      renderHome();

      expect(await screen.findByText("≥ 3.0× su promedio")).toBeInTheDocument();
    });

    it("shows Ideas with its count and the title and note of the latest idea, in one line each", async () => {
      stubSummary();
      renderHome();

      const card = await screen.findByRole("region", { name: "Ideas" });
      expect(within(card).getByText("12")).toBeInTheDocument();
      expect(within(card).getByText("An example idea title")).toHaveClass("truncate", "text-text");
      expect(within(card).getByText("An example note for the idea.")).toHaveClass(
        "truncate",
        "text-action",
      );
      expect(within(card).getByRole("button", { name: "Ver ideas →" })).toBeInTheDocument();
    });

    it("draws Ideas without the lines of the idea when core has no latest idea", async () => {
      stubSummary(() => summaryWith({ latest_idea: null }));
      renderHome();

      const card = await screen.findByRole("region", { name: "Ideas" });
      expect(within(card).getByText("12")).toBeInTheDocument();
      expect(within(card).queryByText("An example idea title")).not.toBeInTheDocument();
      expect(within(card).queryByText("An example note for the idea.")).not.toBeInTheDocument();
      expect(within(card).getByRole("button", { name: "Ver ideas →" })).toBeInTheDocument();
    });

    it("leaves out the line the latest idea does not have", async () => {
      stubSummary(() =>
        summaryWith({ latest_idea: { id: "5d7e9f1a", title: null, note: "Only a note." } }),
      );
      renderHome();

      const card = await screen.findByRole("region", { name: "Ideas" });
      expect(within(card).getByText("Only a note.")).toBeInTheDocument();
      expect(within(card).queryByText("An example idea title")).not.toBeInTheDocument();
    });

    it("lists the top hits, each row a link to the original in a new tab", async () => {
      stubSummary();
      renderHome();

      const list = await screen.findByRole("list");
      expect(within(list).getAllByRole("listitem")).toHaveLength(2);
      const [first, second] = within(list).getAllByRole("link");
      if (first === undefined || second === undefined) {
        throw new Error("Expected two rows");
      }

      expect(first).toHaveAttribute("href", "https://www.example.com/watch?v=hit1");
      expect(first).toHaveAttribute("target", "_blank");
      expect(first).toHaveAttribute("rel", "noopener noreferrer");
      expect(within(first).getByText("The example hit")).toBeInTheDocument();
      expect(within(first).getByRole("img", { name: "YouTube" })).toBeInTheDocument();
      expect(within(first).getByText("YouTube · Example Channel")).toBeInTheDocument();
      expect(within(first).getByText("hace 2 días")).toBeInTheDocument();
      expect(within(first).getByText("6.1×")).toHaveClass("text-signal", "font-mono");
      expect(within(first).getByText("Nuevo")).toBeInTheDocument();

      expect(second).toHaveAttribute("href", "https://news.example.com/articles/hit2");
      expect(within(second).getByText("Web · Example Feed")).toBeInTheDocument();
      expect(within(second).getByText("hace 1 día")).toBeInTheDocument();
      expect(within(second).getByText("4.4×")).toBeInTheDocument();
      expect(within(second).getByText("Idea")).toBeInTheDocument();
    });

    it("draws the state of each row with the dot of its tone", async () => {
      stubSummary(() =>
        summaryWith({
          top_hits: [
            radarItem({ id: "a", state: "unreviewed", published_at: daysBefore(2) }),
            radarItem({ id: "b", state: "idea", published_at: daysBefore(2) }),
            radarItem({ id: "c", state: "discarded", published_at: daysBefore(2) }),
          ],
        }),
      );
      renderHome();

      const dotOf = async (label: string) => (await screen.findByText(label)).querySelector("span");
      expect(await dotOf("Nuevo")).toHaveClass("bg-signal");
      expect(await dotOf("Idea")).toHaveClass("bg-action");
      const discarded = await dotOf("Descartado");
      expect(discarded).toHaveClass("bg-text-subtle");
      expect(discarded).not.toHaveClass("shadow-[0_0_8px_var(--signal)]");
    });

    it("has the accent of each card: signal in the first two and action in Ideas", async () => {
      stubSummary();
      renderHome();

      for (const [name, accent] of [
        ["Por revisar", "signal"],
        ["Pegaron · 7 días", "signal"],
        ["Ideas", "action"],
      ] as const) {
        const card = await screen.findByRole("region", { name });
        expect(within(card).getByRole("heading", { level: 3 })).toHaveClass(`text-${accent}`);
      }
    });

    it("has the heading of the list and what the number means", async () => {
      stubSummary();
      renderHome();

      expect(
        await screen.findByRole("heading", { name: "LO QUE MÁS PEGÓ · 7 DÍAS" }),
      ).toBeInTheDocument();
      expect(screen.getByText("vistas vs el promedio de la cuenta")).toBeInTheDocument();
    });

    it("dates a row by its capture when the item has no publication date", async () => {
      stubSummary(() =>
        summaryWith({
          top_hits: [radarItem({ published_at: null, captured_at: daysBefore(3) })],
        }),
      );
      renderHome();

      expect(await screen.findByText("hace 3 días")).toBeInTheDocument();
    });

    it("shows the platform alone when the item has no account, and its link when it has no title", async () => {
      stubSummary(() =>
        summaryWith({
          top_hits: [
            radarItem({
              account: null,
              title: null,
              url: "https://www.example.com/watch?v=untitled",
              published_at: daysBefore(2),
            }),
          ],
        }),
      );
      renderHome();

      const row = await screen.findByRole("link");
      expect(within(row).getByText("YouTube")).toBeInTheDocument();
      expect(within(row).getByText("https://www.example.com/watch?v=untitled")).toHaveClass(
        "font-mono",
      );
    });

    it("does not make a link of an item whose URL is not a web link", async () => {
      stubSummary(() =>
        summaryWith({
          top_hits: [
            radarItem({
              url: "javascript:alert(1)",
              title: "Not a link",
              published_at: daysBefore(2),
            }),
          ],
        }),
      );
      renderHome();

      expect(await screen.findByText("Not a link")).toBeInTheDocument();
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });

    it("does not draw the list when there are no top hits", async () => {
      stubSummary(() => summaryWith({ hits_last_7_days: 0, top_hits: [] }));
      renderHome();

      await screen.findByRole("button", { name: "Abrir radar" });

      expect(screen.queryByRole("list")).not.toBeInTheDocument();
      expect(screen.queryByText("LO QUE MÁS PEGÓ · 7 DÍAS")).not.toBeInTheDocument();
    });

    it("has no Fuentes card and no Próximamente section", async () => {
      stubSummary();
      renderHome();

      await screen.findByRole("button", { name: "Abrir radar" });

      expect(screen.queryByRole("region", { name: "Fuentes" })).not.toBeInTheDocument();
      expect(screen.queryByText(/Próximamente/i)).not.toBeInTheDocument();
      expect(screen.getAllByRole("region")).toHaveLength(4);
    });
  });

  describe("the strip of the sources", () => {
    it("is not drawn when every source is fine", async () => {
      stubSummary();
      renderHome();

      await screen.findByRole("button", { name: "Abrir radar" });

      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("says a source failed, with its name, its code and when", async () => {
      stubSummary(() => summaryWith({ sources: failingSources(1) }));
      renderHome();

      const strip = await screen.findByRole("alert");
      expect(strip).toHaveClass("border-danger", "bg-surface");
      expect(strip).toHaveTextContent("1 fuente con error");
      expect(strip).toHaveTextContent("Example Feed · fetch_error · hace 3 h");
      expect(within(strip).getByRole("button", { name: "Ver fuentes →" })).toBeInTheDocument();
    });

    it("writes the name of the source in plain text and the code and the time in danger, mono", async () => {
      stubSummary(() => summaryWith({ sources: failingSources(1) }));
      renderHome();

      const strip = await screen.findByRole("alert");
      expect(within(strip).getByText("Example Feed")).toHaveClass("font-sans", "text-text-muted");
      for (const text of ["fetch_error", "hace 3 h"]) {
        expect(within(strip).getByText(text)).toHaveClass("font-mono", "text-xs", "text-danger");
      }
    });

    it("writes the code of an unreadable sources file in danger, mono", async () => {
      stubSummary(() =>
        summaryWith({ sources: { status: "sources_missing", error_count: 0, failing: [] } }),
      );
      renderHome();

      const strip = await screen.findByRole("alert");
      expect(within(strip).getByText("sources_missing")).toHaveClass("font-mono", "text-danger");
    });

    it("names the first source and how many more failed", async () => {
      stubSummary(() => summaryWith({ sources: failingSources(2) }));
      renderHome();

      const strip = await screen.findByRole("alert");
      expect(strip).toHaveTextContent("2 fuentes con error");
      expect(strip).toHaveTextContent("Example Feed y 1 más · fetch_error · hace 3 h");
    });

    it("says nothing about when a source that never reported its run failed", async () => {
      const sources: RadarSummary["sources"] = {
        status: "ok",
        error_count: 1,
        failing: [{ id: "feed_broken", name: "Example Feed", error_code: null, last_run_at: null }],
      };
      stubSummary(() => summaryWith({ sources }));
      renderHome();

      const strip = await screen.findByRole("alert");
      expect(strip).toHaveTextContent("1 fuente con error");
      expect(strip).toHaveTextContent(/Example Feed(?! ·)/);
    });

    it.each(["sources_missing", "sources_invalid"] as const)(
      "is drawn when the sources file cannot be used (%s)",
      async (status) => {
        stubSummary(() => summaryWith({ sources: { status, error_count: 0, failing: [] } }));
        renderHome();

        const strip = await screen.findByRole("alert");
        expect(strip).toHaveClass("border-danger", "bg-surface");
        expect(strip).toHaveTextContent("No se pudo leer la configuración de fuentes");
        expect(strip).toHaveTextContent(status);
        expect(within(strip).getByRole("button", { name: "Ver fuentes →" })).toBeInTheDocument();
      },
    );
  });

  describe("the links", () => {
    async function click(name: string) {
      const onOpenRadar = renderHome();
      await userEvent.click(await screen.findByRole("button", { name }));
      return onOpenRadar;
    }

    // Nuevos opens by priority and the other sections by the recent order, as the radar does.
    const DEFAULTS = { datePreset: "7d", hitsOnly: false } as const;

    it("opens Nuevos with every date from Revisar", async () => {
      stubSummary();

      const onOpenRadar = await click("Revisar →");

      expect(onOpenRadar).toHaveBeenCalledExactlyOnceWith({
        ...DEFAULTS,
        section: "new",
        sort: "priority",
        datePreset: "all",
      });
    });

    it("opens Todos, only the hits and 7 days from Ver los que pegaron", async () => {
      stubSummary();

      const onOpenRadar = await click("Ver los que pegaron →");

      expect(onOpenRadar).toHaveBeenCalledExactlyOnceWith({
        ...DEFAULTS,
        section: "all",
        sort: "recent",
        hitsOnly: true,
        datePreset: "7d",
      });
    });

    it("opens Ideas with every date from Ver ideas", async () => {
      stubSummary();

      const onOpenRadar = await click("Ver ideas →");

      expect(onOpenRadar).toHaveBeenCalledExactlyOnceWith({
        ...DEFAULTS,
        section: "ideas",
        sort: "recent",
        datePreset: "all",
      });
    });

    it("opens the default radar view from Abrir radar", async () => {
      stubSummary();

      const onOpenRadar = await click("Abrir radar");

      expect(onOpenRadar).toHaveBeenCalledExactlyOnceWith({
        ...DEFAULTS,
        section: "new",
        sort: "priority",
      });
    });

    it("opens Fuentes from Ver fuentes", async () => {
      stubSummary(() => summaryWith({ sources: failingSources(1) }));

      const onOpenRadar = await click("Ver fuentes →");

      expect(onOpenRadar).toHaveBeenCalledExactlyOnceWith({
        ...DEFAULTS,
        section: "sources",
        sort: "recent",
      });
    });
  });
});
