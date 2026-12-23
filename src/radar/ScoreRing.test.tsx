import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ScoreRing } from "./ScoreRing";

const ring = () => screen.getByRole("img");

// The score arc is the colored sector of the chart. Where it ends, in degrees clockwise from the
// top of the ring, is the share of the turn it covers; Recharts draws it as an SVG path whose
// first arc ends at the outer edge, around the center that the path itself carries.
function arc(container: HTMLElement) {
  const sector = container.querySelector(".recharts-radial-bar-sectors path");
  if (sector === null) {
    return null;
  }
  const d = sector.getAttribute("d") ?? "";
  const center = { x: Number(sector.getAttribute("cx")), y: Number(sector.getAttribute("cy")) };
  const start = /M\s*(-?[\d.]+),(-?[\d.]+)/.exec(d);
  const end = /A\s*[\d.]+,[\d.]+,0,\s*\d,\d,\s*(-?[\d.]+),(-?[\d.]+)/.exec(d);
  const radii = [...d.matchAll(/A\s*([\d.]+),/g)].map((match) => Number(match[1]));
  if (start === null || end === null) {
    throw new Error(`Not an arc: ${d}`);
  }
  const degrees =
    (Math.atan2(Number(end[1]) - center.x, center.y - Number(end[2])) * 180) / Math.PI;
  return {
    // The arc starts straight above the center.
    startsOnTop: Number(start[1]) === center.x && Number(start[2]) < center.y,
    degrees: (degrees + 360) % 360,
    radii,
  };
}

describe("ScoreRing", () => {
  describe("ok", () => {
    it("shows the rounded score, the word 'prioridad' and a name that says the score", () => {
      render(<ScoreRing status="ok" score={30.4} />);

      expect(ring()).toHaveAccessibleName("Prioridad 30");
      expect(screen.getByText("30")).toBeInTheDocument();
      expect(screen.getByText("prioridad")).toBeInTheDocument();
      expect(ring()).toHaveAttribute("data-status", "ok");
      expect(ring()).toHaveClass("border-action");
    });

    it("rounds half up, and a score of 100 reads 100", () => {
      const { rerender } = render(<ScoreRing status="ok" score={14.5} />);
      expect(screen.getByText("15")).toBeInTheDocument();

      rerender(<ScoreRing status="ok" score={100} />);
      expect(screen.getByText("100")).toBeInTheDocument();
      expect(ring()).toHaveAccessibleName("Prioridad 100");
    });

    it("draws an arc of score / 100 of the turn, from the top and clockwise", () => {
      const { container } = render(<ScoreRing status="ok" score={62.4} />);

      const drawn = arc(container);
      expect(drawn?.startsOnTop).toBe(true);
      expect(drawn?.degrees).toBeCloseTo(0.624 * 360, 1);
    });

    it("draws the arc from the exact score, not from the rounded number", () => {
      const { container } = render(<ScoreRing status="ok" score={14.6} />);

      // The number says 15, 54 degrees; the arc covers 14.6 %, 52.56 degrees.
      expect(screen.getByText("15")).toBeInTheDocument();
      expect(arc(container)?.degrees).toBeCloseTo(0.146 * 360, 1);
    });

    it("draws a ring of 38 px of diameter and 4 px of thickness, in a box of 44 px", () => {
      const { container } = render(<ScoreRing status="ok" score={50} />);

      expect(arc(container)?.radii).toEqual([19, 15]);
      expect(container.querySelector("[data-slot='chart']")).toHaveClass("size-11");
    });

    it("is not a tab stop: the chart has no keyboard layer", () => {
      const { container } = render(<ScoreRing status="ok" score={50} />);

      expect(container.querySelector("[tabindex='0']")).toBeNull();
    });
  });

  describe("no_performance_data", () => {
    it("shows the score with 'sin datos de desempeño' and a name that says it", () => {
      const { container } = render(<ScoreRing status="no_performance_data" score={38.2} />);

      expect(ring()).toHaveAccessibleName("Prioridad 38, sin datos de desempeño");
      expect(screen.getByText("38")).toBeInTheDocument();
      expect(screen.getByText("sin datos de desempeño")).toBeInTheDocument();
      expect(ring()).toHaveClass("border-action");
      // It is out of 100 as well: a score of 38 covers 38 % of the turn.
      expect(arc(container)?.degrees).toBeCloseTo(0.382 * 360, 1);
    });
  });

  describe("pending_judgment", () => {
    it("shows a dash, no arc and 'pendiente de juicio', with the border of the track", () => {
      const { container } = render(<ScoreRing status="pending_judgment" score={null} />);

      expect(ring()).toHaveAccessibleName("Prioridad pendiente de juicio");
      expect(screen.getByText("—")).toHaveClass("text-text-subtle");
      expect(screen.getByText("pendiente de juicio")).toBeInTheDocument();
      expect(ring()).toHaveClass("border-border");
      expect(ring()).not.toHaveClass("border-action");
      expect(arc(container)).toBeNull();
      // The empty track is still drawn.
      expect(container.querySelector(".recharts-radial-bar-background-sector")).not.toBeNull();
    });

    it("has no score even if core sent one with the pending status", () => {
      render(<ScoreRing status="pending_judgment" score={12} />);

      expect(screen.getByText("—")).toBeInTheDocument();
      expect(screen.queryByText("12")).not.toBeInTheDocument();
    });

    it("does not show a score for a judged item that has none", () => {
      render(<ScoreRing status="ok" score={null} />);

      expect(ring()).toHaveAccessibleName("Prioridad pendiente de juicio");
    });
  });
});
