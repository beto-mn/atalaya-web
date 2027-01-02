import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { BottomSheet } from "./BottomSheet";
import { element } from "../testElement";

interface Props {
  onClose?: (() => void) | null;
  onScrimClick?: () => void;
  variant?: "glass" | "solid" | "cover";
  field?: boolean;
}

function Sheet({ onClose = vi.fn(), onScrimClick, variant, field = false }: Props) {
  return (
    <BottomSheet
      labelledBy="sheet-title"
      onClose={onClose}
      onScrimClick={onScrimClick}
      variant={variant}
    >
      <h2 id="sheet-title">Example sheet</h2>
      {field && <input aria-label="Field" autoFocus />}
      <button type="button">First</button>
      <button type="button">Last</button>
    </BottomSheet>
  );
}

const dialog = () => screen.getByRole("dialog", { name: "Example sheet" });
function scrimBefore(): Element {
  const scrim = dialog().previousElementSibling;
  if (scrim === null) {
    throw new Error("The sheet has no scrim before it");
  }
  return scrim;
}
const part = (name: string) => dialog().querySelector(`[data-part="${name}"]`);

describe("BottomSheet", () => {
  describe("what it is", () => {
    it("is a modal dialog named by its title", () => {
      render(<Sheet />);

      expect(dialog()).toHaveAttribute("aria-modal", "true");
    });

    it("has a scrim over the screen, a grabber and a body", () => {
      render(<Sheet />);

      const scrim = dialog().parentElement;
      expect(scrim).toHaveAttribute("data-part", "scrim");
      expect(scrim).toHaveClass("fixed", "inset-0", "z-50", "bg-scrim", "items-end");
      expect(part("handle")).toHaveClass("h-1", "w-9", "bg-border-strong");
      expect(part("body")).toContainElement(screen.getByRole("button", { name: "First" }));
    });

    it("is glass with 28 px corners by default, and 390 px wide at most", () => {
      render(<Sheet />);

      expect(dialog()).toHaveClass(
        "rounded-t-[28px]",
        "bg-surface-glass",
        "w-[390px]",
        "max-w-full",
      );
      expect(part("shadow")).not.toBeNull();
      expect(part("edge")).not.toBeNull();
    });

    it("is solid with 20 px corners in the other variant, resting on the tab bar", () => {
      render(<Sheet variant="solid" />);

      expect(dialog()).toHaveClass("rounded-t-[20px]", "bg-surface", "fixed", "z-45");
      expect(dialog()).toHaveClass("bottom-[calc(68px+env(safe-area-inset-bottom))]");
      expect(dialog()).not.toHaveClass("bg-surface-glass");
      expect(part("handle")).toHaveClass("w-10");
      // The scrim is its own layer, under the tab bar (z 40), not around the sheet.
      expect(dialog().previousElementSibling).toHaveClass("fixed", "inset-0", "z-30", "bg-scrim");
    });
  });

  describe("the cover variant", () => {
    it("is opaque with 28 px corners and its own border, over the whole screen", () => {
      render(<Sheet variant="cover" />);

      expect(dialog()).toHaveClass(
        "rounded-t-[28px]",
        "bg-surface",
        "border",
        "border-b-0",
        "border-border",
        "relative",
        "w-[390px]",
        "max-w-full",
      );
      expect(dialog()).not.toHaveClass("bg-surface-glass");
      expect(dialog()).not.toHaveClass("fixed");
      expect(part("handle")).toHaveClass("h-1", "w-9", "bg-border-strong");
      expect(part("edge")).toBeNull();
      expect(part("shadow")).toBeNull();
    });

    it("has a scrim that holds the sheet and covers the tab bar", () => {
      render(<Sheet variant="cover" />);

      const scrim = dialog().parentElement;
      expect(scrim).toHaveAttribute("data-part", "scrim");
      expect(scrim).toHaveClass("fixed", "inset-0", "z-50", "bg-scrim", "items-end");
    });

    it("closes with a tap on the scrim and with Escape, but not with a tap inside", async () => {
      const onClose = vi.fn();
      const onScrimClick = vi.fn();
      const user = userEvent.setup();
      render(<Sheet variant="cover" onClose={onClose} onScrimClick={onScrimClick} />);

      await user.click(screen.getByRole("button", { name: "First" }));
      expect(onScrimClick).not.toHaveBeenCalled();
      await user.click(element(dialog().parentElement));
      expect(onScrimClick).toHaveBeenCalledOnce();
      await user.keyboard("{Escape}");
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  describe("its position", () => {
    it("has one position utility in each look: the glass sheet is relative, inside its scrim", () => {
      render(<Sheet />);

      expect(dialog()).toHaveClass("relative");
      expect(dialog()).not.toHaveClass("fixed");
    });

    it("has one position utility in each look: the solid sheet is fixed, over the tab bar", () => {
      render(<Sheet variant="solid" />);

      expect(dialog()).toHaveClass("fixed");
      expect(dialog()).not.toHaveClass("relative");
      // Its edge is its own border; nothing in it needs a positioned parent besides `fixed`.
      expect(dialog().querySelector('[data-part="edge"]')).toBeNull();
    });
  });

  describe("its height", () => {
    it("never passes the screen: at most 100dvh less a margin, with the body scrolling inside", () => {
      render(<Sheet />);

      expect(dialog()).toHaveClass("max-h-[calc(100dvh-3rem)]", "flex", "flex-col");
      expect(part("body")).toHaveClass("min-h-0", "flex-1", "overflow-y-auto");
      // The grabber stays where it is while the body scrolls.
      expect(part("handle")?.parentElement).toHaveClass("shrink-0");
    });

    it("keeps the bottom of its content off the home bar of the phone", () => {
      render(<Sheet />);

      expect(dialog()).toHaveClass("pb-[env(safe-area-inset-bottom)]");
    });

    it("leaves room for the tab bar in the solid variant", () => {
      render(<Sheet variant="solid" />);

      expect(dialog()).toHaveClass("max-h-[calc(100dvh-68px-env(safe-area-inset-bottom)-3rem)]");
    });
  });

  describe("the focus", () => {
    it("goes to the sheet when nothing inside takes it", () => {
      render(<Sheet />);

      expect(dialog()).toHaveFocus();
    });

    it("stays on the field that takes it by itself", () => {
      render(<Sheet field />);

      expect(screen.getByRole("textbox", { name: "Field" })).toHaveFocus();
    });

    it("cycles inside with Tab and Shift+Tab", async () => {
      render(<Sheet field />);
      const user = userEvent.setup();
      const last = screen.getByRole("button", { name: "Last" });
      const field = screen.getByRole("textbox", { name: "Field" });

      await user.tab({ shift: true });
      expect(last).toHaveFocus();
      await user.tab();
      expect(field).toHaveFocus();
    });

    it("goes back to the element that had it when the sheet closes", async () => {
      function Page() {
        const [open, setOpen] = useState(false);
        return (
          <>
            <button
              type="button"
              onClick={() => {
                setOpen(true);
              }}
            >
              Open
            </button>
            {open && (
              <Sheet
                onClose={() => {
                  setOpen(false);
                }}
              />
            )}
          </>
        );
      }
      render(<Page />);
      const user = userEvent.setup();
      screen.getByRole("button", { name: "Open" }).focus();

      await user.keyboard("{Enter}");
      expect(dialog()).toHaveFocus();
      await user.keyboard("{Escape}");

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
    });
  });

  describe("closing", () => {
    it("asks to close with Escape", async () => {
      const onClose = vi.fn();
      render(<Sheet onClose={onClose} />);

      await userEvent.keyboard("{Escape}");

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("does nothing with Escape when it cannot be closed", async () => {
      render(<Sheet onClose={null} />);

      await userEvent.keyboard("{Escape}");

      expect(dialog()).toBeInTheDocument();
    });

    it("does not close with a tap on the scrim unless it is told to", async () => {
      const onClose = vi.fn();
      render(<Sheet onClose={onClose} />);

      await userEvent.click(dialog().parentElement as Element);

      expect(onClose).not.toHaveBeenCalled();
    });

    it("reports a tap on the scrim, but not one inside the sheet", async () => {
      const onScrimClick = vi.fn();
      render(<Sheet onScrimClick={onScrimClick} />);

      await userEvent.click(screen.getByRole("button", { name: "First" }));
      expect(onScrimClick).not.toHaveBeenCalled();

      await userEvent.click(dialog().parentElement as Element);
      expect(onScrimClick).toHaveBeenCalledTimes(1);
    });

    it("reports a tap on the scrim of the solid variant", async () => {
      const onScrimClick = vi.fn();
      render(<Sheet variant="solid" onScrimClick={onScrimClick} />);

      await userEvent.click(scrimBefore());

      expect(onScrimClick).toHaveBeenCalledTimes(1);
    });
  });
});
