import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { OPEN_SHAPE, CLOSED_SHAPE, ledBox, tabBox } from "./ledGeometry";
import type { ModuleId, NavigableModuleId } from "./modules";
import { SidebarLed } from "./SidebarLed";

function renderSidebar(
  props: {
    activeId?: ModuleId;
    defaultOpen?: boolean;
    reducedMotion?: boolean;
    onNavigate?: (id: NavigableModuleId) => void;
  } = {},
) {
  const onNavigate = props.onNavigate ?? vi.fn<(id: NavigableModuleId) => void>();
  const view = render(
    <SidebarLed
      activeId={props.activeId ?? "radar"}
      onNavigate={onNavigate}
      defaultOpen={props.defaultOpen}
      reducedMotion={props.reducedMotion ?? false}
    />,
  );
  const rerender = (activeId: ModuleId) => {
    view.rerender(
      <SidebarLed
        activeId={activeId}
        onNavigate={onNavigate}
        defaultOpen={props.defaultOpen}
        reducedMotion={props.reducedMotion ?? false}
      />,
    );
  };
  return { ...view, onNavigate, rerender };
}

const part = (container: HTMLElement, name: string) =>
  container.querySelector<SVGElement | HTMLElement>(`[data-part="${name}"]`);

describe("SidebarLed", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe("open and closed", () => {
    it("starts open, with the brand, the six modules and the footer", () => {
      renderSidebar();

      const sidebar = screen.getByRole("complementary", { name: "Barra lateral" });
      expect(sidebar).toHaveAttribute("data-open", "true");
      expect(sidebar).toHaveClass("w-66");
      expect(screen.getByText("ATALAYA")).toBeInTheDocument();
      expect(screen.getAllByRole("listitem")).toHaveLength(6);
      expect(screen.getByText("v0.1 · local")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Cerrar barra lateral" })).toHaveAttribute(
        "aria-expanded",
        "true",
      );
    });

    it("closes to the icon rail and opens again with the toggle", async () => {
      renderSidebar();
      const user = userEvent.setup();

      await user.click(screen.getByRole("button", { name: "Cerrar barra lateral" }));

      const sidebar = screen.getByRole("complementary");
      expect(sidebar).toHaveAttribute("data-open", "false");
      expect(sidebar).toHaveClass("w-26");
      expect(screen.queryByText("ATALAYA")).not.toBeInTheDocument();
      expect(screen.queryByText("v0.1 · local")).not.toBeInTheDocument();
      expect(screen.queryByText("Pronto")).not.toBeInTheDocument();
      // The labels stay for assistive technology, and the items shrink to 44 px squares.
      expect(screen.getByRole("button", { name: "Inicio" })).toHaveClass("w-11");
      expect(screen.getByRole("button", { name: "Tech Radar, pronto" })).toHaveClass("w-11");
      const open = screen.getByRole("button", { name: "Abrir barra lateral" });
      expect(open).toHaveAttribute("aria-expanded", "false");

      await user.click(open);

      expect(screen.getByRole("complementary")).toHaveAttribute("data-open", "true");
      expect(screen.getByText("ATALAYA")).toBeInTheDocument();
    });

    it("can start closed", () => {
      renderSidebar({ defaultOpen: false });

      expect(screen.getByRole("complementary")).toHaveAttribute("data-open", "false");
      expect(screen.getByRole("button", { name: "Abrir barra lateral" })).toBeInTheDocument();
    });
  });

  describe("active item", () => {
    it("marks the active module as the current page, with a bold label and the nav icon color", () => {
      renderSidebar({ activeId: "radar" });

      const active = screen.getByRole("button", { name: "Radar de contenido" });
      expect(active).toHaveAttribute("aria-current", "page");
      expect(active).toHaveClass("font-semibold", "text-text");
      expect(active).not.toHaveClass("bg-surface-hover");
      expect(active.querySelector("svg")).toHaveClass("text-nav-active-icon");
      const other = screen.getByRole("button", { name: "Inicio" });
      expect(other).not.toHaveAttribute("aria-current");
      expect(other).toHaveClass("bg-surface-hover", "text-text-muted");
      const soon = screen.getByRole("button", { name: "Tech Radar, pronto" });
      expect(soon).toHaveClass("bg-surface-hover", "text-text-subtle");
    });

    it("draws the active tab and the LED at the item's position, open and closed", async () => {
      const { container } = renderSidebar({ activeId: "radar" });

      const tab = part(container, "tab");
      const led = part(container, "led");
      expect(tab?.style.top).toBe(`${String(tabBox(OPEN_SHAPE, 1).top)}px`);
      expect(tab?.style.left).toBe("28px");
      expect(led?.style.top).toBe(`${String(ledBox(OPEN_SHAPE, 1).top)}px`);
      expect(led?.querySelector("path")).toHaveAttribute(
        "stroke",
        expect.stringContaining("url(#"),
      );

      await userEvent.click(screen.getByRole("button", { name: "Cerrar barra lateral" }));

      expect(part(container, "tab")?.style.left).toBe(`${String(CLOSED_SHAPE.tabLeft)}px`);
      expect(part(container, "led")?.style.width).toBe(
        `${String(ledBox(CLOSED_SHAPE, 1).width)}px`,
      );
    });

    it("draws the indicator at the first item when the first item is the active one", () => {
      const { container } = renderSidebar({ activeId: "home" });

      expect(part(container, "tab")?.style.top).toBe("82px");
      expect(part(container, "tab")).toHaveAttribute("data-index", "0");
    });
  });

  describe("modules that do not exist yet", () => {
    it('show "Pronto" and cannot be clicked', async () => {
      const { onNavigate } = renderSidebar();

      expect(screen.getAllByText("Pronto")).toHaveLength(4);
      for (const name of ["Tech Radar", "Finanzas", "Chat", "Hub"]) {
        const row = screen.getByRole("button", { name: `${name}, pronto` });
        expect(row).toBeDisabled();
        expect(within(row).getByText("Pronto")).toBeInTheDocument();
        await userEvent.click(row);
      }
      expect(onNavigate).not.toHaveBeenCalled();
    });

    it("do not show Pronto on the modules that exist", () => {
      renderSidebar();

      for (const name of ["Inicio", "Radar de contenido"]) {
        expect(within(screen.getByRole("button", { name })).queryByText("Pronto")).toBeNull();
      }
    });
  });

  describe("navigation", () => {
    it("asks to navigate to the module that was clicked", async () => {
      const { onNavigate } = renderSidebar({ activeId: "radar" });

      await userEvent.click(screen.getByRole("button", { name: "Radar de contenido" }));
      expect(onNavigate).toHaveBeenLastCalledWith("radar");

      await userEvent.click(screen.getByRole("button", { name: "Inicio" }));
      expect(onNavigate).toHaveBeenLastCalledWith("home");
      expect(onNavigate).toHaveBeenCalledTimes(2);
    });

    it("can be used with the keyboard", async () => {
      const { onNavigate } = renderSidebar({ activeId: "radar" });
      const user = userEvent.setup();

      await user.tab();
      expect(screen.getByRole("button", { name: "Cerrar barra lateral" })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole("button", { name: "Inicio" })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole("button", { name: "Radar de contenido" })).toHaveFocus();
      await user.keyboard("{Enter}");

      expect(onNavigate).toHaveBeenCalledWith("radar");
    });
  });

  describe("change of item", () => {
    function startChange() {
      vi.useFakeTimers();
      const view = renderSidebar({ activeId: "home" });
      act(() => {
        view.rerender("radar");
      });
      return view;
    }

    const advance = (ms: number) => {
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    };

    it("runs the four steps of the change in 240 ms", () => {
      const { container } = startChange();
      const sidebar = screen.getByRole("complementary");
      const inicio = screen.getByRole("button", { name: "Inicio" });
      const radar = screen.getByRole("button", { name: "Radar de contenido" });

      // 0 ms: the previous item is still active, with its LED at full strength.
      expect(sidebar).toHaveAttribute("data-phase", "0");
      expect(part(container, "tab")).toHaveAttribute("data-index", "0");
      expect(part(container, "led")?.style.opacity).toBe("1");
      expect(part(container, "travel")).toBeNull();
      expect(inicio).toHaveClass("font-semibold");
      advance(79);
      expect(sidebar).toHaveAttribute("data-phase", "0");

      // 80 ms: the old LED drops to 50 % and a light runs along the panel edge.
      advance(1);
      expect(sidebar).toHaveAttribute("data-phase", "1");
      expect(part(container, "led")?.style.opacity).toBe("0.5");
      expect(part(container, "led")).toHaveAttribute("data-index", "0");
      expect(part(container, "travel")).not.toBeNull();
      expect(part(container, "travel")?.style.top).toBe("118px");
      expect(part(container, "travel")?.style.height).toBe("52px");
      // The fade ends use the token, so the glow of the light does not turn gray in light mode.
      expect(part(container, "travel")?.style.background).toBe(
        "linear-gradient(to bottom, var(--signal-transparent), var(--signal) 30% 70%, var(--signal-transparent))",
      );
      expect(inicio).toHaveClass("font-semibold");

      // 160 ms: the light enters the new tab, which is at 60 % with its LED at 50 %.
      advance(80);
      expect(sidebar).toHaveAttribute("data-phase", "2");
      expect(part(container, "tab")).toHaveAttribute("data-index", "1");
      expect(part(container, "tab")?.style.opacity).toBe("0.6");
      expect(part(container, "led")?.style.opacity).toBe("0.5");
      expect(part(container, "entry")).not.toBeNull();
      expect(part(container, "travel")).toBeNull();
      expect(radar).toHaveClass("font-semibold");

      // 240 ms: the new item is active.
      advance(80);
      expect(sidebar).toHaveAttribute("data-phase", "settled");
      expect(part(container, "tab")?.style.opacity).toBe("1");
      expect(part(container, "led")?.style.opacity).toBe("1");
      expect(part(container, "entry")).toBeNull();
      expect(radar).toHaveClass("font-semibold");
      expect(inicio).not.toHaveClass("font-semibold");
    });

    it("eases every step with the curve of the design", () => {
      const { container } = startChange();

      expect(part(container, "tab")?.style.transition).toBe(
        "opacity 80ms cubic-bezier(0.2, 0, 0, 1)",
      );
    });

    it("enters the new tab from below when moving up", () => {
      vi.useFakeTimers();
      const view = renderSidebar({ activeId: "radar" });
      act(() => {
        view.rerender("home");
      });

      advance(80);
      advance(80);

      expect(part(view.container, "entry")?.querySelector("path")?.getAttribute("d")).toMatch(
        /^M221\.7 118V103/,
      );
    });

    it("cuts straight to the new item with reduced motion", () => {
      vi.useFakeTimers();
      const view = renderSidebar({ activeId: "home", reducedMotion: true });

      act(() => {
        view.rerender("radar");
      });

      expect(screen.getByRole("complementary")).toHaveAttribute("data-phase", "settled");
      expect(part(view.container, "tab")).toHaveAttribute("data-index", "1");
      expect(part(view.container, "led")?.style.opacity).toBe("1");
      expect(part(view.container, "travel")).toBeNull();
      expect(part(view.container, "entry")).toBeNull();
      expect(screen.getByRole("button", { name: "Radar de contenido" })).toHaveClass(
        "font-semibold",
      );
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
