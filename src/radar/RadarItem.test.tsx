import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { MANUAL, NOW, TREND, VIDEO } from "./fixtures";
import { RadarItem, type RadarItemActions, type RadarItemPriority } from "./RadarItem";
import type { RadarItemData } from "./types";

function renderItem(item: RadarItemData, highlighted?: boolean, priority?: RadarItemPriority) {
  const actions: RadarItemActions = {
    onSaveIdea: vi.fn<(id: string) => void>(),
    onDiscard: vi.fn<(id: string) => void>(),
    onUndo: vi.fn<(id: string) => void>(),
    onEditNote: vi.fn<(id: string) => void>(),
  };
  render(
    <RadarItem
      item={item}
      now={NOW}
      actions={actions}
      highlighted={highlighted}
      priority={priority}
    />,
  );
  return actions;
}

const row = () => screen.getByRole("article");

describe("RadarItem", () => {
  describe("an item with all its data", () => {
    it("shows the source, title, excerpt and meta", () => {
      renderItem(VIDEO);

      expect(screen.getByRole("img", { name: "YouTube" })).toBeInTheDocument();
      expect(screen.getByText("@canal.ejemplo")).toBeInTheDocument();
      expect(screen.getByText("YouTube · EE. UU.")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
        "Cómo armamos un set de grabación con 300 dólares",
      );
      expect(screen.getByRole("heading")).toHaveClass("font-sans");
      expect(
        screen.getByText("Recorrido por luces, audio y fondo con piezas baratas."),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Video largo · 12:48 · publicado 14 dic · leído hoy 07:02"),
      ).toBeInTheDocument();
      expect(screen.queryByText("Manual")).not.toBeInTheDocument();
      expect(screen.queryByText(/Tu nota/)).not.toBeInTheDocument();
    });

    it("shows views, likes and comments with their labels, and the outlier", () => {
      renderItem(VIDEO);

      for (const [value, label] of [
        ["48.2 K", "Vistas"],
        ["3.1 K", "Likes"],
        ["412", "Coment."],
      ]) {
        expect(screen.getByText(value ?? "")).toBeInTheDocument();
        expect(screen.getByText(label ?? "")).toBeInTheDocument();
      }
      expect(screen.getByText("4.4×")).toBeInTheDocument();
      expect(screen.getByText("pegó")).toBeInTheDocument();
    });

    it("is a flat row: a plain article with no canvas", () => {
      renderItem(VIDEO);

      expect(row().querySelector("canvas")).toBeNull();
      expect(row()).toHaveClass("bg-surface", "rounded-[20px]");
    });

    it("shows the outlier below 3.0 without the hit border", () => {
      renderItem({ ...VIDEO, outlier_ratio: 0.8 });

      expect(screen.getByText("0.8×")).toBeInTheDocument();
      expect(screen.getByText("vs. su cuenta")).toBeInTheDocument();
      expect(screen.queryByText("pegó")).not.toBeInTheDocument();
    });

    it("shows no data for the outlier when it is null", () => {
      renderItem({ ...VIDEO, outlier_ratio: null });

      expect(screen.getByText("sin datos")).toBeInTheDocument();
    });
  });

  describe("states", () => {
    it("unreviewed: label Nuevo, border, and the open, idea and discard buttons", () => {
      renderItem(VIDEO);

      expect(row()).toHaveAttribute("data-state", "unreviewed");
      expect(row()).toHaveClass("border-border");
      expect(row()).not.toHaveClass("opacity-60");
      expect(screen.getByText("TU DECISIÓN")).toBeInTheDocument();
      expect(screen.getByText("Nuevo")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Abrir el original" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Guardar como idea" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Descartar" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Deshacer" })).not.toBeInTheDocument();
    });

    it("idea: label Idea, action border, and open and undo buttons", () => {
      renderItem({ ...VIDEO, state: "idea" });

      expect(row()).toHaveAttribute("data-state", "idea");
      expect(row()).toHaveClass("border-action");
      expect(screen.getByText("Idea")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Abrir el original" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Deshacer" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Guardar como idea" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Descartar" })).not.toBeInTheDocument();
    });

    it("discarded: label Descartado, dimmed to 60 %, and open and undo buttons", () => {
      renderItem({ ...VIDEO, state: "discarded" });

      expect(row()).toHaveAttribute("data-state", "discarded");
      expect(row()).toHaveClass("opacity-60");
      expect(screen.getByText("Descartado")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Abrir el original" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Deshacer" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Guardar como idea" })).not.toBeInTheDocument();
    });

    it("emits the item id for each button and does nothing else", async () => {
      const actions = renderItem(VIDEO);

      await userEvent.click(screen.getByRole("button", { name: "Guardar como idea" }));
      await userEvent.click(screen.getByRole("button", { name: "Descartar" }));

      expect(actions.onSaveIdea).toHaveBeenCalledExactlyOnceWith("item-video");
      expect(actions.onDiscard).toHaveBeenCalledExactlyOnceWith("item-video");
      expect(actions.onUndo).not.toHaveBeenCalled();
    });

    it("emits the item id when undoing", async () => {
      const actions = renderItem({ ...VIDEO, state: "idea" });

      await userEvent.click(screen.getByRole("button", { name: "Deshacer" }));

      expect(actions.onUndo).toHaveBeenCalledExactlyOnceWith("item-video");
    });

    it("opens the original in a new tab without leaking the opener", () => {
      renderItem(VIDEO);

      const link = screen.getByRole("link", { name: "Abrir el original" });
      expect(link).toHaveAttribute("href", VIDEO.url);
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    });

    it("does not draw a link for an address that is not a web link", () => {
      renderItem({ ...VIDEO, url: "javascript:alert(1)" });

      expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });
  });

  describe("a trend", () => {
    it("shows the approximate traffic instead of views, likes and comments", () => {
      renderItem(TREND);

      expect(screen.getByText("50K+")).toBeInTheDocument();
      expect(screen.getByText("búsquedas")).toBeInTheDocument();
      expect(screen.queryByText("Vistas")).not.toBeInTheDocument();
      expect(screen.queryByText("Likes")).not.toBeInTheDocument();
      expect(screen.queryByText("Coment.")).not.toBeInTheDocument();
      expect(screen.getByText("sin datos")).toBeInTheDocument();
      expect(screen.getByText("Google Trends · EE. UU.")).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "Google Trends" })).toBeInTheDocument();
    });

    it("shows a dash when the traffic is not known", () => {
      renderItem({ ...TREND, approx_traffic: null });

      expect(screen.getByText("—", { selector: "span.font-mono.text-base" })).toBeInTheDocument();
    });
  });

  describe("a manual capture, with the fields core leaves null", () => {
    it("shows only the platform when there is no account and no market", () => {
      renderItem(MANUAL);

      expect(screen.getByText("Instagram")).toBeInTheDocument();
      expect(screen.queryByText(/·/, { selector: "span.text-xs" })).not.toBeInTheDocument();
      expect(screen.queryByText("@canal.ejemplo")).not.toBeInTheDocument();
      expect(within(row()).queryByText("Instagram · México")).not.toBeInTheDocument();
    });

    it("shows the platform and the market, but no account, when there is a market", () => {
      renderItem({ ...MANUAL, market: "mx" });

      expect(screen.getByText("Instagram · México")).toBeInTheDocument();
    });

    it("uses the link as the title, in mono with the title's size and weight", () => {
      renderItem(MANUAL);

      const title = screen.getByRole("heading", { level: 3 });
      expect(title).toHaveTextContent("https://www.instagram.com/p/Est4dio789/");
      expect(title).toHaveClass("font-mono", "text-md", "font-semibold");
    });

    it("has no excerpt line", () => {
      renderItem(MANUAL);

      expect(row().querySelectorAll("p")).toHaveLength(1);
    });

    it("leaves format and duration out of the meta", () => {
      renderItem(MANUAL);

      expect(screen.getByText("capturado 15 dic")).toBeInTheDocument();
    });

    it("shows a dash with its label for each metric that is null, and no data for the outlier", () => {
      renderItem(MANUAL);

      const dashes = screen.getAllByText("—", { selector: "span.font-mono.text-base" });
      expect(dashes).toHaveLength(3);
      for (const label of ["Vistas", "Likes", "Coment."]) {
        expect(screen.getByText(label)).toBeInTheDocument();
      }
      expect(screen.getByText("sin datos")).toBeInTheDocument();
    });

    it("shows the Manual pill with the hand icon, the action border and the label in 500", () => {
      renderItem(MANUAL);

      const pill = screen.getByText("Manual");
      expect(pill).toHaveClass("border-action", "rounded-full", "px-1.5", "py-0.5", "gap-1");
      expect(pill).toHaveClass("text-xs", "font-medium", "text-text");
      expect(pill.querySelector("svg")).toHaveClass("lucide-hand", "text-nav-active-icon");
    });

    it("shows the pill by origin, even when the other fields are filled", () => {
      renderItem({ ...VIDEO, origin: "manual" });

      expect(screen.getByText("Manual")).toBeInTheDocument();
      expect(screen.getByText("@canal.ejemplo")).toBeInTheDocument();
    });
  });

  describe("the owner's note", () => {
    it("shows the note strip with the pencil, and no strip without a note", async () => {
      const actions = renderItem(MANUAL);

      const strip = screen.getByText("Tu nota: estructura del carrusel para adaptar").parentElement;
      expect(strip).toHaveClass("bg-action-soft");
      await userEvent.click(screen.getByRole("button", { name: "Editar nota" }));
      expect(actions.onEditNote).toHaveBeenCalledExactlyOnceWith("item-manual");
    });

    it("has no strip when the note is null", () => {
      renderItem(VIDEO);

      expect(screen.queryByRole("button", { name: "Editar nota" })).not.toBeInTheDocument();
    });

    it("shows a note on an item with all its data", () => {
      renderItem({ ...VIDEO, note: "usar en el video de setup" });

      expect(screen.getByText("Tu nota: usar en el video de setup")).toBeInTheDocument();
    });
  });

  describe("highlighted, as the item a duplicate capture pointed to", () => {
    it("draws the 1.5 px outline in signal with its two glows, and no tag inside the row", () => {
      renderItem(MANUAL, true);

      expect(row()).toHaveClass(
        "border-[1.5px]",
        "border-signal",
        "shadow-[0_0_14px_var(--signal-glow),inset_0_0_8px_var(--signal)]",
      );
      expect(row()).not.toHaveClass("border", "border-border");
      // The tag is drawn above the row, by the list.
      expect(screen.queryByText("Ya estaba en tu radar")).not.toBeInTheDocument();
    });

    it("keeps the dimmed look of a discarded item", () => {
      renderItem({ ...MANUAL, state: "discarded" }, true);

      expect(row()).toHaveClass("border-signal", "opacity-60");
    });

    it("is the normal row by default", () => {
      renderItem(MANUAL);

      expect(row()).toHaveClass("border", "border-border");
      expect(row()).not.toHaveClass("border-signal");
    });
  });

  describe("the priority block", () => {
    const PRIORITY: RadarItemPriority = {
      ring: <div data-testid="ring" />,
      line: <div data-testid="line" />,
    };
    const follows = (first: HTMLElement, second: HTMLElement) =>
      Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

    it("draws nothing of it when the caller passes none", () => {
      renderItem(VIDEO);

      expect(screen.queryByTestId("ring")).not.toBeInTheDocument();
      expect(screen.queryByTestId("line")).not.toBeInTheDocument();
    });

    it("puts the ring between the metrics and the outlier box, inside the row", () => {
      renderItem(VIDEO, false, PRIORITY);

      const ring = screen.getByTestId("ring");
      expect(row()).toContainElement(ring);
      expect(follows(screen.getByText("Coment."), ring)).toBe(true);
      expect(follows(ring, screen.getByText("4.4×"))).toBe(true);
    });

    it("puts the line under the meta and before the note", () => {
      renderItem({ ...VIDEO, note: "usar en el video de setup" }, false, PRIORITY);

      const line = screen.getByTestId("line");
      expect(row()).toContainElement(line);
      expect(follows(screen.getByText(/leído hoy 07:02/), line)).toBe(true);
      expect(follows(line, screen.getByText("Tu nota: usar en el video de setup"))).toBe(true);
    });

    it("keeps the actions of the row when the block is there", async () => {
      const actions = renderItem(VIDEO, false, PRIORITY);

      await userEvent.click(screen.getByRole("button", { name: "Descartar" }));

      expect(actions.onDiscard).toHaveBeenCalledExactlyOnceWith("item-video");
    });
  });
});
