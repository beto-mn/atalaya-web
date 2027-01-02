import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { MANUAL, NOW, TREND, VIDEO } from "./fixtures";
import type { RadarItemActions } from "./itemParts";
import { RadarCard } from "./RadarCard";
import type { RadarItemData } from "./types";
import { element } from "../testElement";

function renderCard(item: RadarItemData, highlighted?: boolean, priority?: ReactNode) {
  const actions: RadarItemActions = {
    onSaveIdea: vi.fn<(id: string) => void>(),
    onDiscard: vi.fn<(id: string) => void>(),
    onUndo: vi.fn<(id: string) => void>(),
    onEditNote: vi.fn<(id: string) => void>(),
  };
  render(
    <RadarCard
      item={item}
      now={NOW}
      actions={actions}
      highlighted={highlighted}
      priority={priority}
    />,
  );
  return actions;
}

const card = () => screen.getByRole("article");

describe("RadarCard", () => {
  describe("an item with all its data", () => {
    it("shows the source, the title, the excerpt and the meta", () => {
      renderCard(VIDEO);

      expect(screen.getByRole("img", { name: "YouTube" })).toBeInTheDocument();
      expect(screen.getByText("@canal.ejemplo")).toBeInTheDocument();
      expect(screen.getByText("YouTube · EE. UU.")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
        "Cómo armamos un set de grabación con 300 dólares",
      );
      expect(
        screen.getByText("Recorrido por luces, audio y fondo con piezas baratas."),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Video largo · 12:48 · publicado 14 dic · leído hoy 07:02"),
      ).toBeInTheDocument();
      expect(screen.queryByText("Manual")).not.toBeInTheDocument();
    });

    it("is a flat card of 20 px corners with a padding of 16, a column with no canvas", () => {
      renderCard(VIDEO);

      expect(card().querySelector("canvas")).toBeNull();
      expect(card()).toHaveClass("flex-col", "gap-3", "p-4", "rounded-[20px]", "bg-surface");
    });

    it("lets the title break between words, so it is not split letter by letter", () => {
      renderCard(VIDEO);

      expect(screen.getByRole("heading")).toHaveClass("break-words", "font-sans");
    });

    it("has the outlier box at the top right, 76 px wide", () => {
      renderCard(VIDEO);

      const box = screen.getByText("4.4×").parentElement;
      expect(box).toHaveAttribute("data-outlier", "hit");
      expect(box).toHaveClass("w-19", "border-signal");
      expect(within(element(box)).getByText("pegó")).toBeInTheDocument();
      expect(card().firstElementChild).toContainElement(box);
    });

    it("spreads views, likes and comments over the width, in three columns", () => {
      renderCard(VIDEO);

      for (const [value, label] of [
        ["48.2 K", "Vistas"],
        ["3.1 K", "Likes"],
        ["412", "Coment."],
      ]) {
        expect(screen.getByText(value ?? "")).toBeInTheDocument();
        expect(screen.getByText(label ?? "")).toBeInTheDocument();
      }
      expect(screen.getByText("Vistas").closest(".justify-between")).not.toBeNull();
      expect(screen.getByText("Vistas").parentElement).toHaveClass("w-16", "items-end");
    });
  });

  describe("a trend", () => {
    it('shows one block, "50K+ búsquedas", instead of the three metrics', () => {
      renderCard(TREND);

      expect(screen.getByText("50K+")).toBeInTheDocument();
      expect(screen.getByText("búsquedas")).toBeInTheDocument();
      expect(screen.queryByText("Vistas")).not.toBeInTheDocument();
      expect(screen.queryByText("Likes")).not.toBeInTheDocument();
      expect(screen.getByText("sin datos")).toBeInTheDocument();
    });
  });

  describe("a manual capture", () => {
    it("has the Manual pill, its link as the title in mono, its note and dashes for what it lacks", () => {
      renderCard(MANUAL);

      expect(screen.getByText("Manual")).toBeInTheDocument();
      expect(screen.getByRole("heading")).toHaveTextContent(
        "https://www.instagram.com/p/Est4dio789/",
      );
      expect(screen.getByRole("heading")).toHaveClass("font-mono");
      expect(screen.getByText("Tu nota: estructura del carrusel para adaptar")).toBeInTheDocument();
      expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(3);
    });

    it("asks to edit the note from its pencil", async () => {
      const actions = renderCard(MANUAL);

      await userEvent.click(screen.getByRole("button", { name: "Editar nota" }));

      expect(actions.onEditNote).toHaveBeenCalledWith(MANUAL.id);
    });
  });

  describe("the priority", () => {
    it("draws what the caller gives, between the meta and the note", () => {
      renderCard({ ...VIDEO, note: "a note" }, false, <p>the priority line</p>);

      const line = screen.getByText("the priority line");
      expect(screen.getByText(/^Video largo/).nextElementSibling).toBe(line);
      expect(line.nextElementSibling).toHaveTextContent("Tu nota: a note");
    });

    it("draws nothing when the caller gives nothing", () => {
      renderCard(VIDEO);

      expect(screen.queryByText("the priority line")).not.toBeInTheDocument();
    });
  });

  describe("the decision", () => {
    it("has TU DECISIÓN under a divider, with the state and the three buttons of a new item", () => {
      renderCard(VIDEO);

      expect(card().querySelector(".h-px.w-full.bg-border")).not.toBeNull();
      expect(screen.getByText("TU DECISIÓN")).toHaveClass("tracking-[1px]", "text-text-subtle");
      expect(screen.getByText("Nuevo")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Abrir el original" })).toHaveAttribute(
        "href",
        VIDEO.url,
      );
      expect(screen.getByRole("button", { name: "Guardar como idea" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Descartar" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Deshacer" })).not.toBeInTheDocument();
    });

    it("asks to save as an idea and to discard", async () => {
      const actions = renderCard(VIDEO);
      const user = userEvent.setup();

      await user.click(screen.getByRole("button", { name: "Guardar como idea" }));
      await user.click(screen.getByRole("button", { name: "Descartar" }));

      expect(actions.onSaveIdea).toHaveBeenCalledWith(VIDEO.id);
      expect(actions.onDiscard).toHaveBeenCalledWith(VIDEO.id);
    });

    it("has the border of the action color and a lit dot in an idea, and only undo", async () => {
      const actions = renderCard({ ...VIDEO, state: "idea" });

      expect(card()).toHaveAttribute("data-state", "idea");
      expect(card()).toHaveClass("border-action");
      expect(screen.getByText("Idea").previousElementSibling).toHaveClass("bg-action");
      expect(screen.queryByRole("button", { name: "Guardar como idea" })).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Abrir el original" })).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Deshacer" }));
      expect(actions.onUndo).toHaveBeenCalledWith(VIDEO.id);
    });

    it("is dimmed when discarded, with the border of a new item, and only undo", () => {
      renderCard({ ...VIDEO, state: "discarded" });

      expect(card()).toHaveAttribute("data-state", "discarded");
      expect(card()).toHaveClass("border-border", "opacity-60");
      expect(screen.getByText("Descartado")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Deshacer" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Descartar" })).not.toBeInTheDocument();
    });

    it("gives the icon buttons 30 px and a touch area of 36 by 44", () => {
      renderCard(VIDEO);

      for (const name of ["Guardar como idea", "Descartar"]) {
        const button = screen.getByRole("button", { name });
        expect(button).toHaveClass("size-[30px]", "rounded-full");
        // 30 px with a 1 px border: 3 px at the sides and 7 px above and below from the border box
        // (36 × 44) is 4 px and 8 px from the padding box, where the insets are measured.
        expect(button).toHaveClass(
          "max-md:before:-inset-x-1",
          "max-md:before:-inset-y-2",
          "max-md:before:absolute",
        );
      }
      expect(screen.getByRole("link", { name: "Abrir el original" })).toHaveClass(
        "max-md:before:-inset-x-1",
        "max-md:before:-inset-y-2",
      );
    });

    it("has no link to open when the address is not a web one", () => {
      renderCard({ ...VIDEO, url: "javascript:alert(1)" });

      expect(screen.queryByRole("link", { name: "Abrir el original" })).not.toBeInTheDocument();
    });
  });

  describe("the duplicate that a capture pointed to", () => {
    it("is outlined in signal instead of the border of its state", () => {
      renderCard({ ...VIDEO, state: "idea" }, true);

      expect(card()).toHaveClass("border-[1.5px]", "border-signal");
      expect(card()).not.toHaveClass("border-action");
    });

    it("stays dimmed when it is discarded", () => {
      renderCard({ ...VIDEO, state: "discarded" }, true);

      expect(card()).toHaveClass("border-signal", "opacity-60");
    });
  });
});
