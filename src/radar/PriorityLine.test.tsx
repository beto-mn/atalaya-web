import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubViewport } from "../shell/testViewport";
import { PriorityLine } from "./PriorityLine";

const PENDING_TEXT = "El pilar y el motivo llegan cuando la IA lo revise.";
const REASON = "Una receta de cena que se prepara en diez minutos.";
const help = () => screen.getByRole("button", { name: "Cómo leer el puntaje" });

describe("PriorityLine", () => {
  beforeEach(() => {
    // jsdom has no canvas: the help decides its glass from a probe that gets no WebGL2.
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  });

  it("shows the pillar as a chip, the reason and the help button", () => {
    render(<PriorityLine status="ok" pillar="Recetas rápidas" reason={REASON} />);

    expect(screen.getByText("✦ Recetas rápidas")).toHaveClass("bg-action-soft", "rounded-full");
    expect(screen.getByText(REASON)).toBeInTheDocument();
    expect(help()).toBeInTheDocument();
    expect(screen.queryByText(PENDING_TEXT)).not.toBeInTheDocument();
  });

  it("shows the same for an item with no performance data", () => {
    render(<PriorityLine status="no_performance_data" pillar="Viajes en tren" reason={REASON} />);

    expect(screen.getByText("✦ Viajes en tren")).toBeInTheDocument();
    expect(screen.getByText(REASON)).toBeInTheDocument();
  });

  it("leaves out the chip when the pillar is null and keeps the reason and the help", () => {
    render(<PriorityLine status="ok" pillar={null} reason={REASON} />);

    expect(screen.queryByText(/✦/)).not.toBeInTheDocument();
    expect(screen.getByText(REASON)).toBeInTheDocument();
    expect(help()).toBeInTheDocument();
  });

  it("leaves out the reason when it is null and keeps the chip and the help", () => {
    render(<PriorityLine status="no_performance_data" pillar="Jardinería urbana" reason={null} />);

    expect(screen.getByText("✦ Jardinería urbana")).toBeInTheDocument();
    expect(help()).toBeInTheDocument();
  });

  it("keeps only the help when a judged item has neither, as core sends it today", () => {
    const { container } = render(<PriorityLine status="ok" pillar={null} reason={null} />);

    expect(screen.queryByText(/✦/)).not.toBeInTheDocument();
    expect(screen.queryByText(PENDING_TEXT)).not.toBeInTheDocument();
    expect(container.textContent).toBe("");
    expect(help()).toBeInTheDocument();
  });

  it("says the pillar and the reason come when the AI reviews an item that is pending", () => {
    const { container } = render(
      <PriorityLine status="pending_judgment" pillar={null} reason={null} />,
    );

    expect(screen.getByText(PENDING_TEXT)).toHaveClass("text-text-subtle");
    expect(container.querySelector("svg.lucide-hourglass")).not.toBeNull();
    expect(screen.queryByText(/✦/)).not.toBeInTheDocument();
  });

  it("does not show a pillar or a reason on a pending item, even if they came", () => {
    render(<PriorityLine status="pending_judgment" pillar="Viajes en tren" reason={REASON} />);

    expect(screen.getByText(PENDING_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(/✦/)).not.toBeInTheDocument();
    expect(screen.queryByText(REASON)).not.toBeInTheDocument();
  });

  describe("the mobile line", () => {
    beforeEach(() => {
      stubViewport({ width: 390 });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const LONG_REASON =
      "Una receta de cena que se prepara en diez minutos y que encaja con lo que tu marca cuenta.";

    it("puts the compact ring, the pillar and the help in one row, and the reason under it", () => {
      render(
        <PriorityLine
          variant="mobile"
          status="ok"
          score={72.4}
          pillar="Recetas rápidas"
          reason={LONG_REASON}
        />,
      );

      const ring = screen.getByRole("img", { name: "Prioridad 72" });
      const pillar = screen.getByText("✦ Recetas rápidas");
      const row = ring.parentElement;
      expect(row).toContainElement(pillar);
      expect(row).toContainElement(help());
      expect(row).not.toContainElement(screen.getByText(LONG_REASON));
      expect(row?.nextElementSibling).toBe(screen.getByText(LONG_REASON));
      expect(ring).toHaveClass("rounded-full");
      expect(pillar).toHaveClass("bg-action-soft", "rounded-full");
    });

    it("lets the reason wrap: it is not truncated", () => {
      render(
        <PriorityLine variant="mobile" status="ok" score={50} pillar={null} reason={LONG_REASON} />,
      );

      expect(screen.getByText(LONG_REASON)).not.toHaveClass("truncate");
      expect(screen.getByText(LONG_REASON)).toHaveClass("text-sm", "text-text");
    });

    it("keeps the ring and the help when the pillar and the reason are null", () => {
      render(<PriorityLine variant="mobile" status="ok" score={50} pillar={null} reason={null} />);

      expect(screen.getByRole("img", { name: "Prioridad 50" })).toBeInTheDocument();
      expect(screen.queryByText(/✦/)).not.toBeInTheDocument();
      expect(help()).toBeInTheDocument();
    });

    it("shows the score of an item with no performance data with its own word", () => {
      render(
        <PriorityLine
          variant="mobile"
          status="no_performance_data"
          score={38.2}
          pillar="Viajes en tren"
          reason={REASON}
        />,
      );

      expect(
        screen.getByRole("img", { name: "Prioridad 38, sin datos de desempeño" }),
      ).toBeInTheDocument();
      expect(screen.getByText("✦ Viajes en tren")).toBeInTheDocument();
      expect(screen.getByText(REASON)).toBeInTheDocument();
    });

    it("says the pillar and the reason come later on an item that is pending, and shows no pillar", () => {
      render(
        <PriorityLine
          variant="mobile"
          status="pending_judgment"
          score={null}
          pillar="Viajes en tren"
          reason={REASON}
        />,
      );

      const ring = screen.getByRole("img", { name: "Prioridad pendiente de juicio" });
      expect(within(ring).getByText("—")).toBeInTheDocument();
      expect(screen.getByText(PENDING_TEXT)).toHaveClass("text-text-subtle");
      expect(screen.queryByText(/✦/)).not.toBeInTheDocument();
      expect(screen.queryByText(REASON)).not.toBeInTheDocument();
    });

    it("gives the help button a touch area of 36 by 44", () => {
      render(<PriorityLine variant="mobile" status="ok" score={50} pillar={null} reason={null} />);

      expect(help()).toHaveClass("max-md:before:-inset-x-[11px]", "max-md:before:-inset-y-[15px]");
    });
  });
});
