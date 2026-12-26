import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MobileHeader } from "./MobileHeader";

describe("MobileHeader", () => {
  it("has the brand, the eyebrow and the title of the page", () => {
    render(<MobileHeader eyebrow="EXAMPLE · 3 THINGS" title="Example page" />);

    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByText("ATALAYA")).toHaveClass("font-display", "text-md", "tracking-[2px]");
    expect(screen.getByText("EXAMPLE · 3 THINGS")).toHaveClass(
      "text-xs",
      "font-semibold",
      "text-signal",
    );
    const title = screen.getByRole("heading", { level: 1, name: "Example page" });
    expect(title).toHaveClass("font-display", "text-xl", "text-text");
  });

  it("leaves an empty place at the right of the brand, ready for other controls", () => {
    const { container } = render(<MobileHeader eyebrow="EYEBROW" title="Title" />);

    const slot = container.querySelector('[data-part="actions"]');
    expect(slot).toBeEmptyDOMElement();
    expect(slot?.previousElementSibling).toHaveClass("flex-1");
    expect(slot?.parentElement?.firstElementChild).toHaveClass("size-2", "bg-signal");
  });

  it("shows what it is given at the right of the brand", () => {
    const { container } = render(
      <MobileHeader
        eyebrow="EYEBROW"
        title="Title"
        actions={<button type="button">Control</button>}
      />,
    );

    expect(container.querySelector('[data-part="actions"]')).toContainElement(
      screen.getByRole("button", { name: "Control" }),
    );
  });
});
