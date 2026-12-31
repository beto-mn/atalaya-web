import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Inbox, Lightbulb } from "lucide-react";
import type { HTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BarItem } from "./BarItem";
import { GlassBar } from "./GlassBar";

// The WebGL glass needs a GPU that jsdom does not have. It is a third-party boundary, so the
// test replaces only it with a box that shows the props the bar gives it, and keeps the rest
// of the host as the bar styles it. What the real glass does to the host (it removes its fill,
// border, shadow and backdrop-filter) is not simulated: the tests check that the design's
// edge and shadow are not on the host.
interface GlassStubProps extends HTMLAttributes<HTMLDivElement> {
  material: string;
  tint: number;
  blur: number;
  optics: object;
}

vi.mock("@/components/liquid-glass/glass-card", () => ({
  GlassCard: ({ material, tint, blur, optics, children, ...rest }: GlassStubProps) => (
    <div
      data-testid="webgl-glass"
      data-material={material}
      data-tint={tint}
      data-blur={blur}
      data-optics={JSON.stringify(optics)}
      {...rest}
    >
      {children}
    </div>
  ),
}));

// The tab list is inside the glass, which is its parent: the one that has the fill, the frost,
// the edge and the shadow.
function surfaceOf(tablist: HTMLElement): HTMLElement {
  const surface = tablist.parentElement;
  if (surface === null) {
    throw new Error("The tab list has no parent");
  }
  return surface;
}

function renderBar(glass: boolean, onSelect = vi.fn<(id: string) => void>()) {
  render(
    <GlassBar label="Secciones" glass={glass}>
      <BarItem
        icon={Inbox}
        label="Nuevos"
        active
        onSelect={() => {
          onSelect("new");
        }}
      />
      <BarItem
        icon={Lightbulb}
        label="Ideas"
        active={false}
        onSelect={() => {
          onSelect("ideas");
        }}
      />
      <BarItem
        icon={Lightbulb}
        label="Todos"
        active={false}
        onSelect={() => {
          onSelect("all");
        }}
      />
    </GlassBar>,
  );
  return onSelect;
}

describe("GlassBar", () => {
  it("draws the CSS glass when WebGL is not used: filled, frosted, with the edge and the shadow", () => {
    renderBar(false);

    const bar = surfaceOf(screen.getByRole("tablist", { name: "Secciones" }));
    expect(screen.queryByTestId("webgl-glass")).not.toBeInTheDocument();
    expect(bar).toHaveClass("rounded-full", "h-13", "bg-glass-fill", "backdrop-blur-[3px]");
    expect(bar.querySelector('[data-part="shadow"]')).toHaveClass("shadow-glass");
    expect(bar.querySelector('[data-part="edge"]')).toHaveClass(
      "border-glass-edge",
      "shadow-[inset_0_1px_0_var(--highlight)]",
    );
  });

  it("asks the WebGL glass for clear glass with the design's fill, blur and no rim lines", () => {
    renderBar(true);

    const bar = screen.getByTestId("webgl-glass");
    // The tab list is a child of the glass, not the glass itself.
    expect(bar).not.toHaveAttribute("role");
    expect(surfaceOf(screen.getByRole("tablist", { name: "Secciones" }))).toBe(bar);
    expect(bar).toHaveAttribute("data-material", "clear");
    // glass-fill: white at 12 % in light mode (#FFFFFF1F) and nothing in dark mode.
    expect(bar).toHaveAttribute("data-tint", "0.12");
    expect(JSON.parse(bar.dataset.optics ?? "")).toEqual({
      borderAlpha: 0,
      outlineAlpha: 0,
      saturation: 1,
      dark: { tint: 0 },
    });
    expect(bar).toHaveAttribute("data-blur", "3");
    expect(bar).toHaveClass("rounded-full", "h-13");
  });

  it("keeps the design's shadow and edge as children of the WebGL bar, not on the host", () => {
    renderBar(true);

    const bar = screen.getByTestId("webgl-glass");
    // The glass removes the host's fill, border, shadow and backdrop-filter: none is asked of the host.
    expect(bar.className).not.toMatch(/shadow|bg-glass|backdrop|border-glass/);
    expect(bar).toHaveClass("border-0!");
    expect(bar.querySelector('[data-part="shadow"]')).toHaveClass("shadow-glass", "-z-2");
    expect(bar.querySelector('[data-part="edge"]')).toHaveClass("border-glass-edge");
    expect(bar.querySelector('[data-part="edge"]')).toHaveClass(
      "shadow-[inset_0_1px_0_var(--highlight)]",
    );
    expect(bar.querySelector('[data-part="shadow"]')?.parentElement).toBe(bar);
  });

  describe("choosing the look from the browser", () => {
    function stubBrowser({ webgl2, reducedMotion }: { webgl2: boolean; reducedMotion: boolean }) {
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
        webgl2 ? ({ getExtension: () => null } as unknown as RenderingContext) : null,
      );
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: reducedMotion && query === "(prefers-reduced-motion: reduce)",
      }));
      render(
        <GlassBar label="Secciones">
          <BarItem icon={Inbox} label="Nuevos" active onSelect={() => undefined} />
        </GlassBar>,
      );
    }

    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    it("uses the WebGL glass with WebGL2 and full motion", () => {
      stubBrowser({ webgl2: true, reducedMotion: false });

      expect(screen.getByTestId("webgl-glass")).toBeInTheDocument();
    });

    it("uses the CSS glass with reduced motion, even with WebGL2", () => {
      stubBrowser({ webgl2: true, reducedMotion: true });

      expect(screen.queryByTestId("webgl-glass")).not.toBeInTheDocument();
      expect(surfaceOf(screen.getByRole("tablist"))).toHaveClass("backdrop-blur-[3px]");
    });

    it("keeps the CSS glass accessible: a named tab list with its selected tab", () => {
      stubBrowser({ webgl2: false, reducedMotion: false });

      expect(screen.getByRole("tablist", { name: "Secciones" })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Nuevos", selected: true })).toBeInTheDocument();
    });
  });

  it("marks the active item as the selected tab and the others as not selected", () => {
    renderBar(false);

    expect(screen.getByRole("tab", { name: "Nuevos" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Ideas" })).toHaveAttribute("aria-selected", "false");
  });

  it("styles the active item with the signal outline and the default one muted", () => {
    renderBar(false);

    const active = screen.getByRole("tab", { name: "Nuevos" });
    expect(active).toHaveClass("fade-outline", "shadow-ambient-signal", "text-text", "font-medium");
    expect(active.querySelector("svg")).toHaveClass("text-nav-active-icon");
    const idle = screen.getByRole("tab", { name: "Ideas" });
    expect(idle).toHaveClass("text-text-muted", "font-normal");
    expect(idle).not.toHaveClass("fade-outline");
    expect(idle.querySelector("svg")).toHaveClass("text-text-muted");
  });

  it("selects an item with the pointer", async () => {
    const onSelect = renderBar(false);

    await userEvent.click(screen.getByRole("tab", { name: "Ideas" }));

    expect(onSelect).toHaveBeenCalledWith("ideas");
  });

  it("puts only the active tab in the tab order and selects with Enter and Space", async () => {
    const onSelect = renderBar(false);
    const user = userEvent.setup();

    expect(screen.getByRole("tab", { name: "Ideas" })).toHaveAttribute("tabindex", "-1");
    await user.tab();
    expect(screen.getByRole("tab", { name: "Nuevos" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenLastCalledWith("new");
    await user.keyboard("[Space]");
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("moves the focus with the arrows, wrapping, and with Home and End", async () => {
    renderBar(false);
    const user = userEvent.setup();
    await user.tab();

    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Ideas" })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Todos" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Nuevos" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Todos" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Nuevos" })).toHaveFocus();
  });

  describe("with an action", () => {
    function renderBarWithAction() {
      render(
        <GlassBar
          label="Secciones"
          glass={false}
          action={<button type="button">Capturar link</button>}
        >
          <BarItem icon={Inbox} label="Nuevos" active onSelect={() => undefined} />
          <BarItem icon={Lightbulb} label="Ideas" active={false} onSelect={() => undefined} />
        </GlassBar>,
      );
    }

    it("puts the action after the tabs and a divider, outside the tab list", () => {
      renderBarWithAction();

      const tablist = screen.getByRole("tablist", { name: "Secciones" });
      const action = screen.getByRole("button", { name: "Capturar link" });
      expect(tablist).not.toContainElement(action);
      expect(within(tablist).getAllByRole("tab")).toHaveLength(2);
      const surface = surfaceOf(tablist);
      expect(action.parentElement).toBe(surface);
      const divider = surface.querySelector('[data-part="divider"]');
      expect(divider).toHaveClass("h-6", "w-px", "bg-border-strong");
      expect(tablist.compareDocumentPosition(divider ?? tablist)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(divider?.compareDocumentPosition(action)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it("keeps the arrows between the tabs: the action is not one of them", async () => {
      renderBarWithAction();
      const user = userEvent.setup();
      await user.tab();

      await user.keyboard("{ArrowRight}");
      expect(screen.getByRole("tab", { name: "Ideas" })).toHaveFocus();
      await user.keyboard("{ArrowRight}");
      expect(screen.getByRole("tab", { name: "Nuevos" })).toHaveFocus();
    });

    it("draws no divider without an action", () => {
      renderBar(false);

      expect(document.querySelector('[data-part="divider"]')).not.toBeInTheDocument();
    });
  });

  describe("the compact bar", () => {
    function renderCompact(glass: boolean) {
      render(
        <GlassBar
          label="Secciones"
          glass={glass}
          compact
          action={
            <button type="button" aria-label="Capturar">
              +
            </button>
          }
        >
          <BarItem
            icon={Inbox}
            label="Nuevos · 138"
            active
            compact
            caption="Nuevos"
            onSelect={() => undefined}
          />
          <BarItem
            icon={Lightbulb}
            label="Ideas · 12"
            active={false}
            compact
            caption="12"
            onSelect={() => undefined}
          />
        </GlassBar>,
      );
      return surfaceOf(screen.getByRole("tablist", { name: "Secciones" }));
    }

    it("takes the whole width, with the design's padding of 5 and the same 52 px height", () => {
      const surface = renderCompact(false);

      expect(surface).toHaveClass("w-full", "h-13", "p-[5px]", "gap-0.5", "rounded-full");
      expect(surface).toHaveClass("backdrop-blur-[6px]");
    });

    it("draws the glass with a frost of 6 when it is WebGL", () => {
      const surface = renderCompact(true);

      expect(surface).toHaveAttribute("data-blur", "6");
    });

    it("puts the action right after the tabs, with no divider", () => {
      const surface = renderCompact(false);

      expect(surface.querySelector('[data-part="divider"]')).toBeNull();
      expect(screen.getByRole("button", { name: "Capturar" }).parentElement).toBe(surface);
      expect(screen.getByRole("tablist")).toHaveClass("flex-1");
    });

    it("names every tab with its count, shows the active one by its name alone and the others as an icon with their count", () => {
      renderCompact(false);

      const active = screen.getByRole("tab", { name: "Nuevos · 138" });
      expect(active).toHaveTextContent(/^Nuevos$/);
      expect(active).toHaveClass("h-[42px]", "font-semibold", "fade-outline");
      const other = screen.getByRole("tab", { name: "Ideas · 12" });
      expect(other).toHaveTextContent("12");
      expect(other).not.toHaveTextContent("Ideas");
      expect(other).toHaveClass("h-[42px]", "flex-1", "flex-col", "text-text-muted");
      expect(other.querySelector("svg")).toHaveClass("lucide-lightbulb");
    });

    it("keeps the arrows between the tabs", async () => {
      renderCompact(false);
      const user = userEvent.setup();
      await user.tab();

      await user.keyboard("{ArrowRight}");

      expect(screen.getByRole("tab", { name: "Ideas · 12" })).toHaveFocus();
    });
  });
});
