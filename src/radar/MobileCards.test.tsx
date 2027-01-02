import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RadarItem } from "../api/radar";
import { stubViewport } from "../shell/testViewport";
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
import { renderWithClient } from "./testRender";
import { element } from "../testElement";

// The list of the radar below 768 px: cards, the priority, the decisions and the note sheet.

const NOW = new Date(2026, 11, 22, 10, 0);

interface Sent {
  id: string;
  body: { state?: RadarItem["state"]; note?: string | null };
}

function accepted(item: RadarItem, body: Sent["body"]): Response {
  const note = body.note === undefined ? item.note : body.note === "" ? null : body.note;
  return jsonResponse({ ...item, state: body.state ?? item.state, note });
}

function setUp(
  items: RadarItem[],
  {
    width = 390,
    total = items.length,
    patch,
  }: { width?: number; total?: number; patch?: (attempt: number) => Response | "accept" } = {},
) {
  stubViewport({ width });
  const sent: Sent[] = [];
  stubCore({
    items: () => radarPage(items, null, total),
    sources: () => [manualSource(), radarSource()],
    patch: (id, body) => {
      const request = { id, body: body as Sent["body"] };
      sent.push(request);
      const answer = patch?.(sent.length) ?? "accept";
      const item = items.find((candidate) => candidate.id === id) ?? radarItem();
      return answer === "accept" ? accepted(item, request.body) : answer;
    },
  });
  renderWithClient(<RadarPage clock={() => NOW} />);
  return sent;
}

const REFUSED = () => jsonResponse({ error_code: "internal_error" }, 500);
const card = () => screen.getByRole("article");
const button = (name: string) => screen.getByRole("button", { name });
const sheet = (name: string) => screen.getByRole("dialog", { name });

const RANKED = radarItem({
  priority_score: 72.4,
  priority_status: "ok",
  relevance: 0.8,
  pillar: "Recetas rápidas",
  priority_reason: "A dinner recipe that takes ten minutes and fits what your brand tells.",
});

describe("the list of the radar at 390 px", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("the cards", () => {
    it("draws a card for each item, not the row of the desktop", async () => {
      setUp([radarItem(), radarArticle()]);

      const cards = await screen.findAllByRole("article");

      expect(cards).toHaveLength(2);
      for (const item of cards) {
        expect(item).toHaveClass("flex-col", "p-4", "rounded-[20px]");
        expect(item).not.toHaveClass("items-center", "gap-5");
      }
      expect(screen.getAllByRole("list")[0]).toHaveClass("gap-2", "max-md:gap-3");
    });

    it("keeps the row of the desktop at 768 px and above", async () => {
      setUp([radarItem(), radarArticle()], { width: 768 });

      const rows = await screen.findAllByRole("article");

      for (const row of rows) {
        expect(row).toHaveClass("items-center", "gap-5");
        expect(row).not.toHaveClass("flex-col");
      }
      expect(screen.getByRole("button", { name: "Mercado Todos" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Filtros" })).not.toBeInTheDocument();
    });

    it("shows a trend as 50K+ búsquedas and an article without metrics", async () => {
      setUp([
        radarItem({
          platform: "google_trends",
          format: "trend",
          approx_traffic: "50K+",
          title: "An example trend",
          metrics: { views: null, likes: null, comments: null, read_at: null },
          outlier_ratio: null,
        }),
        radarArticle(),
      ]);

      const [trend, article] = await screen.findAllByRole("article");

      expect(within(element(trend)).getByText("50K+")).toBeInTheDocument();
      expect(within(element(trend)).getByText("búsquedas")).toBeInTheDocument();
      expect(within(element(trend)).queryByText("Vistas")).not.toBeInTheDocument();
      expect(within(element(article)).getByText("Vistas")).toBeInTheDocument();
    });

    it("shows the three states: new, idea with its note, and discarded dimmed", async () => {
      setUp([
        radarItem({ id: "a".repeat(32) }),
        radarItem({ id: "b".repeat(32), state: "idea", note: "Use it as a hook" }),
        radarItem({ id: "c".repeat(32), state: "discarded" }),
      ]);

      const [fresh, idea, discarded] = await screen.findAllByRole("article");

      expect(fresh).toHaveAttribute("data-state", "unreviewed");
      expect(idea).toHaveClass("border-action");
      expect(within(element(idea)).getByText("Tu nota: Use it as a hook")).toBeInTheDocument();
      expect(discarded).toHaveClass("opacity-60");
    });
  });

  describe("the priority in Nuevos", () => {
    it("has the compact ring and the pillar under the meta, and the reason under them", async () => {
      setUp([RANKED]);

      const ring = await screen.findByRole("img", { name: "Prioridad 72" });

      expect(ring).toHaveClass("rounded-full");
      expect(within(card()).getByText("✦ Recetas rápidas")).toBeInTheDocument();
      const reason = within(card()).getByText(/^A dinner recipe/);
      expect(reason).not.toHaveClass("truncate");
      expect(ring.parentElement?.nextElementSibling).toBe(reason);
      expect(
        within(card()).getByRole("button", { name: "Cómo leer el puntaje" }),
      ).toBeInTheDocument();
    });

    it("opens the help in a sheet with Entendido, and closes it", async () => {
      setUp([RANKED]);
      const user = userEvent.setup();
      await screen.findByRole("img", { name: "Prioridad 72" });

      await user.click(button("Cómo leer el puntaje"));

      const help = sheet("Es una guía, no una predicción");
      expect(within(help).getByRole("button", { name: "Entendido" })).toBeInTheDocument();
      expect(screen.queryByRole("region")).not.toBeInTheDocument();
      // It is outside the card, which a discard dims and which would hold it under the tab bar.
      expect(card()).not.toContainElement(help);
      await user.click(within(help).getByRole("button", { name: "Entendido" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("has no priority line in the sections that do not rank", async () => {
      window.history.replaceState(null, "", "/?seccion=todos");
      setUp([RANKED]);

      await screen.findByRole("article");

      expect(screen.queryByRole("img", { name: /^Prioridad/ })).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Cómo leer el puntaje" }),
      ).not.toBeInTheDocument();
    });

    it("says the judgment is pending for an item the AI has not seen", async () => {
      setUp([radarItem()]);

      expect(
        await screen.findByRole("img", { name: "Prioridad pendiente de juicio" }),
      ).toBeInTheDocument();
      expect(
        within(card()).getByText("El pilar y el motivo llegan cuando la IA lo revise."),
      ).toBeInTheDocument();
    });
  });

  describe("the pages", () => {
    function setUpPages() {
      stubViewport({ width: 390 });
      const page = (first: number, count: number) =>
        Array.from({ length: count }, (_unused, index) =>
          radarItem({
            id: (first + index).toString(16).padStart(32, "0"),
            title: `Example video ${String(first + index)}`,
          }),
        );
      stubCore({
        items: (params) =>
          params.has("cursor")
            ? radarPage(page(51, 50), null, 138)
            : radarPage(page(1, 50), NEXT_CURSOR, 138),
        sources: () => [manualSource(), radarSource()],
      });
      renderWithClient(<RadarPage clock={() => NOW} />);
    }

    it("says how many it shows and loads 50 more with Cargar 50 más", async () => {
      setUpPages();
      const user = userEvent.setup();
      await screen.findAllByRole("article");
      expect(screen.getAllByRole("article")).toHaveLength(50);
      expect(screen.getByText("Mostrando 50 de 138")).toBeInTheDocument();

      await user.click(button("Cargar 50 más"));

      await waitFor(() => {
        expect(screen.getAllByRole("article")).toHaveLength(100);
      });
      expect(screen.getByText("Mostrando 138 de 138 · ya no hay más")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Cargar 50 más" })).not.toBeInTheDocument();
    });

    it("gives the button the look of the design and a touch area of 44 px", async () => {
      setUpPages();
      await screen.findAllByRole("article");

      // Centered and 44 px high whatever the height of the button (37.5 px with its border).
      expect(button("Cargar 50 más")).toHaveClass(
        "max-md:border-border-strong",
        "max-md:px-3.5",
        "max-md:font-semibold",
        "max-md:before:h-11",
      );
    });
  });

  describe("the decisions", () => {
    it("discards a card, offers to undo in the toast and undoes", async () => {
      const sent = setUp([radarItem()]);
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Descartar"));

      const toast = await screen.findByText("Descartado", { selector: "[role=status] span" });
      expect(card()).toHaveAttribute("data-state", "discarded");
      expect(card()).toHaveClass("opacity-60");
      await user.click(
        within(element(toast.closest('[role="status"]'))).getByRole("button", {
          name: "Deshacer",
        }),
      );
      await waitFor(() => {
        expect(card()).toHaveAttribute("data-state", "unreviewed");
      });
      expect(sent.map((request) => request.body)).toEqual([
        { state: "discarded" },
        { state: "unreviewed" },
      ]);
    });

    it("goes back to Nuevo with the undo of the card of an idea", async () => {
      const sent = setUp([radarItem({ state: "idea" })]);
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Deshacer"));

      await waitFor(() => {
        expect(card()).toHaveAttribute("data-state", "unreviewed");
      });
      expect(sent[0]?.body).toEqual({ state: "unreviewed" });
    });

    it("puts the card back and says so when core refuses, and Reintentar saves it", async () => {
      const sent = setUp([radarItem()], {
        patch: (attempt) => (attempt === 1 ? REFUSED() : "accept"),
      });
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Descartar"));

      const alert = await screen.findByRole("alert");
      expect(
        within(alert).getByText('No se pudo guardar "Descartado". El elemento volvió a Nuevo.'),
      ).toBeInTheDocument();
      expect(card()).toHaveAttribute("data-state", "unreviewed");
      await user.click(within(alert).getByRole("button", { name: "Reintentar" }));
      expect(
        await screen.findByText("Descartado", { selector: "[role=status] span" }),
      ).toBeInTheDocument();
      expect(sent).toHaveLength(2);
    });

    it("floats the toast over the tab bar, above the sheets", async () => {
      setUp([radarItem()]);
      await screen.findByRole("article");

      await userEvent.click(button("Descartar"));

      const toast = (
        await screen.findByText("Descartado", { selector: "[role=status] span" })
      ).closest('[role="status"]');
      expect(toast?.parentElement).toHaveClass("max-md:fixed", "max-md:z-70");
    });
  });

  describe("the note sheet", () => {
    it("opens when an item is saved as an idea, with the title of the item and the note empty", async () => {
      setUp([radarItem()]);
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Guardar como idea"));

      const note = sheet("Guardar como idea");
      expect(screen.queryByRole("form", { name: "Guardar como idea" })).not.toBeInTheDocument();
      expect(within(note).getByText("An example video")).toBeInTheDocument();
      expect(within(note).getByText("NOTA · OPCIONAL")).toBeInTheDocument();
      expect(within(note).getByLabelText("NOTA · OPCIONAL")).toHaveValue("");
      expect(within(note).getByLabelText("NOTA · OPCIONAL")).toHaveFocus();
      expect(within(note).getByText("La puedes editar después en Ideas.")).toBeInTheDocument();
      expect(within(note).getByRole("button", { name: "Sin nota" })).toBeInTheDocument();
      expect(within(note).getByRole("button", { name: "Guardar idea" })).toBeInTheDocument();
      expect(note).toHaveClass("rounded-t-[28px]", "bg-surface");
    });

    it("saves the state and the note with Guardar idea, and says it with the undo", async () => {
      const item = radarItem();
      const sent = setUp([item]);
      const user = userEvent.setup();
      await screen.findByRole("article");
      await user.click(button("Guardar como idea"));

      await user.type(screen.getByLabelText("NOTA · OPCIONAL"), "  Use it as a hook ");
      await user.click(button("Guardar idea"));

      await waitFor(() => {
        expect(card()).toHaveAttribute("data-state", "idea");
      });
      expect(sent).toEqual([{ id: item.id, body: { state: "idea", note: "Use it as a hook" } }]);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(within(card()).getByText("Tu nota: Use it as a hook")).toBeInTheDocument();
      const toast = await screen.findByText("Guardado como idea");
      expect(
        within(element(toast.closest('[role="status"]'))).getByRole("button", {
          name: "Deshacer",
        }),
      ).toBeInTheDocument();
    });

    it("saves only the state with Sin nota, even if something was typed", async () => {
      const sent = setUp([radarItem()]);
      const user = userEvent.setup();
      await screen.findByRole("article");
      await user.click(button("Guardar como idea"));
      await user.type(screen.getByLabelText("NOTA · OPCIONAL"), "typed and dropped");

      await user.click(button("Sin nota"));

      await waitFor(() => {
        expect(sent).toHaveLength(1);
      });
      expect(sent[0]?.body).toEqual({ state: "idea" });
    });

    it("leaves the item as it was with Escape, a tap on the scrim and the way out of the screen reader", async () => {
      const sent = setUp([radarItem()]);
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Guardar como idea"));
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await user.click(button("Guardar como idea"));
      await user.click(element(sheet("Guardar como idea").parentElement));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await user.click(button("Guardar como idea"));
      await user.click(
        within(sheet("Guardar como idea")).getByRole("button", { name: "Cancelar" }),
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      expect(card()).toHaveAttribute("data-state", "unreviewed");
      expect(sent).toHaveLength(0);
    });

    it("stops the note at 2000 characters", async () => {
      const sent = setUp([radarItem()]);
      const user = userEvent.setup();
      await screen.findByRole("article");
      await user.click(button("Guardar como idea"));

      await user.click(screen.getByLabelText("NOTA · OPCIONAL"));
      await user.paste("a".repeat(2100));
      await user.click(button("Guardar idea"));

      await waitFor(() => {
        expect(sent).toHaveLength(1);
      });
      expect(sent[0]?.body.note).toHaveLength(2000);
    });

    it("edits the note of an item with the same sheet: Cancelar and Guardar nota", async () => {
      const item = manualItem({ note: "Old note" });
      const sent = setUp([item]);
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Editar nota"));

      const note = sheet("Editar nota");
      expect(within(note).getByLabelText("NOTA")).toHaveValue("Old note");
      expect(
        within(note).queryByText("La puedes editar después en Ideas."),
      ).not.toBeInTheDocument();
      expect(within(note).queryByRole("button", { name: "Sin nota" })).not.toBeInTheDocument();
      await user.click(within(note).getByRole("button", { name: "Cancelar" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(sent).toHaveLength(0);

      await user.click(button("Editar nota"));
      await user.clear(screen.getByLabelText("NOTA"));
      await user.type(screen.getByLabelText("NOTA"), "New note");
      await user.click(button("Guardar nota"));

      expect(await screen.findByText("Nota guardada")).toBeInTheDocument();
      expect(sent).toEqual([{ id: item.id, body: { note: "New note" } }]);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("says it when the note cannot be saved", async () => {
      setUp([manualItem({ note: "Old note" })], { patch: () => REFUSED() });
      const user = userEvent.setup();
      await screen.findByRole("article");
      await user.click(button("Editar nota"));

      await user.click(button("Guardar nota"));

      expect(await screen.findByText("No se pudo guardar la nota.")).toBeInTheDocument();
    });

    it("opens the editor in line, not a sheet, at 768 px and above", async () => {
      setUp([radarItem()], { width: 1024 });
      const user = userEvent.setup();
      await screen.findByRole("article");

      await user.click(button("Guardar como idea"));

      expect(screen.getByRole("form", { name: "Guardar como idea" })).toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
