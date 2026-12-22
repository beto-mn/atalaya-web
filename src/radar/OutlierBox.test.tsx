import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { OutlierBox } from "./OutlierBox";

describe("OutlierBox", () => {
  it("shows a hit with the signal border at 3.0 and above", () => {
    const { container } = render(<OutlierBox ratio={4.4} />);

    expect(screen.getByText("4.4×")).toHaveClass("text-signal");
    expect(screen.getByText("pegó")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("data-outlier", "hit");
    expect(container.firstElementChild).toHaveClass("border-signal", "bg-surface-2");
  });

  it("counts exactly 3.0 as a hit", () => {
    render(<OutlierBox ratio={3} />);

    expect(screen.getByText("3.0×")).toHaveClass("text-signal");
    expect(screen.getByText("pegó")).toBeInTheDocument();
  });

  it("shows the ratio against the account, with no border, below 3.0", () => {
    const { container } = render(<OutlierBox ratio={0.8} />);

    expect(screen.getByText("0.8×")).toHaveClass("text-text");
    expect(screen.getByText("vs. su cuenta")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("data-outlier", "normal");
    expect(container.firstElementChild).not.toHaveClass("border-signal");
  });

  it("shows no data when core sends null", () => {
    const { container } = render(<OutlierBox ratio={null} />);

    expect(screen.getByText("—")).toHaveClass("text-text-subtle");
    expect(screen.getByText("sin datos")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("data-outlier", "none");
  });
});
