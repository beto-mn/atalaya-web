import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
});
