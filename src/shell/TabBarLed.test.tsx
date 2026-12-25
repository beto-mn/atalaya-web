import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { NavigableModuleId } from "./modules";
import { TabBarLed } from "./TabBarLed";
import { stubViewport } from "./testViewport";

function renderBar(
  props: { activeId?: NavigableModuleId; reducedMotion?: boolean } = {},
  onNavigate = vi.fn<(id: NavigableModuleId) => void>(),
) {
  const view = render(
    <TabBarLed
      activeId={props.activeId ?? "home"}
      onNavigate={onNavigate}
      reducedMotion={props.reducedMotion ?? false}
    />,
  );
  const rerender = (activeId: NavigableModuleId) => {
    view.rerender(
      <TabBarLed
        activeId={activeId}
        onNavigate={onNavigate}
        reducedMotion={props.reducedMotion ?? false}
      />,
    );
  };
  return { ...view, onNavigate, rerender };
}

const part = (container: HTMLElement, name: string) =>
  container.querySelector<SVGElement>(`[data-part="${name}"]`);
const bar = () => screen.getByRole("navigation", { name: "Módulos" });
function scrimBefore(): Element {
  const scrim = screen.getByRole("dialog").previousElementSibling;
  if (scrim === null) {
    throw new Error("The sheet has no scrim before it");
  }
  return scrim;
}
const more = () => screen.getByRole("button", { name: "Más" });

describe("TabBarLed", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("the bar", () => {
    it("has Radar, Tech Radar, Inicio in the middle, Finanzas and Más, in five slots of 66.8 px", () => {
      renderBar();

      const names = within(bar())
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label") ?? button.textContent);
      expect(names).toEqual(["Radar", "Tech Radar, pronto", "Inicio", "Finanzas, pronto", "Más"]);
      for (const item of screen.getAllByRole("listitem")) {
        expect(item).toHaveStyle({ width: "66.8px" });
      }
    });

    it("floats at the bottom, 20 px above it and above the safe area, 358 px wide and 64 tall", () => {
      renderBar();

      expect(bar()).toHaveClass(
        "fixed",
        "bottom-[calc(20px+env(safe-area-inset-bottom))]",
        "w-[358px]",
        "h-16",
        "rounded-[32px]",
        "bg-surface",
      );
    });

    it("draws the page as the active tab in the slot of the current module", () => {
      const { container } = renderBar({ activeId: "radar" });

      expect(part(container, "tab")).toHaveAttribute("data-index", "0");
      expect(part(container, "led")).toHaveAttribute("data-index", "0");
      expect(screen.getByRole("button", { name: "Radar" })).toHaveAttribute("aria-current", "page");
      expect(screen.getByRole("button", { name: "Inicio" })).not.toHaveAttribute("aria-current");
    });

    it("gives every tab the full height of the bar, 64 px, for the touch", () => {
      renderBar();

      for (const button of within(bar()).getAllByRole("button")) {
        expect(button).toHaveClass("h-full", "w-full");
      }
    });
  });

  describe("the modules that do not exist yet", () => {
    it('are disabled, named "pronto" and drawn in text-subtle', async () => {
      const { onNavigate } = renderBar();

      for (const name of ["Tech Radar", "Finanzas"]) {
        const tab = screen.getByRole("button", { name: `${name}, pronto` });
        expect(tab).toBeDisabled();
        expect(tab.querySelector("svg")).toHaveClass("text-text-subtle");
        expect(within(tab).getByText(name)).toHaveClass("text-text-subtle");
        await userEvent.click(tab);
      }
      expect(onNavigate).not.toHaveBeenCalled();
    });

    it("are the only ones in text-subtle: the other inactive tabs are in text-muted", () => {
      renderBar({ activeId: "home" });

      expect(within(screen.getByRole("button", { name: "Radar" })).getByText("Radar")).toHaveClass(
        "text-text-muted",
      );
      expect(within(more()).getByText("Más")).toHaveClass("text-text-muted");
    });
  });

  describe("navigation", () => {
    it("asks to open Radar and Inicio when their tab is pressed", async () => {
      const { onNavigate } = renderBar({ activeId: "home" });

      await userEvent.click(screen.getByRole("button", { name: "Radar" }));
      expect(onNavigate).toHaveBeenLastCalledWith("radar");

      await userEvent.click(screen.getByRole("button", { name: "Inicio" }));
      expect(onNavigate).toHaveBeenLastCalledWith("home");
      expect(onNavigate).toHaveBeenCalledTimes(2);
    });

    it("can be used with the keyboard", async () => {
      const { onNavigate } = renderBar({ activeId: "home" });
      const user = userEvent.setup();

      await user.tab();
      expect(screen.getByRole("button", { name: "Radar" })).toHaveFocus();
      await user.keyboard("{Enter}");

      expect(onNavigate).toHaveBeenCalledWith("radar");
    });
  });

  describe("Más", () => {
    it("opens the sheet of the modules to come, with the version", async () => {
      renderBar();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(more()).toHaveAttribute("aria-expanded", "false");

      await userEvent.click(more());

      const sheet = screen.getByRole("dialog", { name: "MÓDULOS" });
      expect(sheet).toHaveAttribute("aria-modal", "true");
      expect(more()).toHaveAttribute("aria-expanded", "true");
      const rows = within(sheet).getAllByRole("listitem");
      expect(rows.map((row) => row.textContent)).toEqual([
        "Tech RadarPróximamente",
        "FinanzasPróximamente",
        "ChatPróximamente",
        "HubPróximamente",
      ]);
      expect(within(sheet).getByText("v0.1 · local")).toBeInTheDocument();
    });

    it("keeps the bar above the scrim and the sheet above the bar, resting 16 px over the bar's top", async () => {
      renderBar();

      await userEvent.click(more());

      const sheet = screen.getByRole("dialog");
      const scrim = sheet.previousElementSibling;
      expect(scrim).toHaveAttribute("data-part", "scrim");
      expect(scrim).toHaveClass("fixed", "inset-0", "z-30", "bg-scrim");
      expect(bar()).toHaveClass("z-40");
      expect(sheet).toHaveClass("z-45", "fixed", "rounded-t-[20px]", "bg-surface");
      // The bar's frame is 104 px, its top edge 84 px from the bottom, and the sheet ends at 68.
      expect(sheet).toHaveClass("bottom-[calc(68px+env(safe-area-inset-bottom))]");
    });

    it.each([
      ["Escape", async () => userEvent.keyboard("{Escape}")],
      ["a tap on the scrim", async () => userEvent.click(scrimBefore())],
      ["Más again", async () => userEvent.click(more())],
    ])("closes with %s", async (_name, close) => {
      renderBar();
      await userEvent.click(more());

      await close();

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(more()).toHaveAttribute("aria-expanded", "false");
    });

    it("closes when a tab that can be opened is pressed, and opens that page", async () => {
      const { onNavigate } = renderBar({ activeId: "home" });
      await userEvent.click(more());

      await userEvent.click(screen.getByRole("button", { name: "Radar" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(onNavigate).toHaveBeenCalledWith("radar");
    });

    it("has a control with a name that closes it, for a screen reader that cannot reach the bar", async () => {
      const user = userEvent.setup();
      renderBar();
      more().focus();
      await user.keyboard("{Enter}");

      await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cerrar" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(more()).toHaveAttribute("aria-expanded", "false");
      expect(more()).toHaveFocus();
    });

    it("does not close with a tap inside the sheet", async () => {
      renderBar();
      await userEvent.click(more());

      await userEvent.click(screen.getByText("Hub"));

      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("takes the focus into the sheet and gives it back to Más when it closes", async () => {
      renderBar();
      const user = userEvent.setup();
      more().focus();

      await user.keyboard("{Enter}");
      expect(screen.getByRole("dialog")).toHaveFocus();

      await user.keyboard("{Escape}");
      expect(more()).toHaveFocus();
    });

    it("keeps the LED on Más while the sheet is open and gives it back to the page when it closes", async () => {
      const { container } = renderBar({ activeId: "home", reducedMotion: true });
      expect(part(container, "led")).toHaveAttribute("data-index", "2");

      await userEvent.click(more());
      expect(part(container, "led")).toHaveAttribute("data-index", "4");
      expect(part(container, "tab")).toHaveAttribute("data-index", "4");
      expect(within(more()).getByText("Más")).toHaveClass("font-semibold", "text-text");
      // The page keeps being the current one.
      expect(screen.getByRole("button", { name: "Inicio" })).toHaveAttribute(
        "aria-current",
        "page",
      );

      await userEvent.keyboard("{Escape}");
      expect(part(container, "led")).toHaveAttribute("data-index", "2");
    });
  });

  describe("change of tab", () => {
    function startChange(from: NavigableModuleId = "home") {
      vi.useFakeTimers();
      const view = renderBar({ activeId: from });
      act(() => {
        view.rerender(from === "home" ? "radar" : "home");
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

      // 0 ms: Inicio is still the active tab, with its LED at full strength.
      expect(bar()).toHaveAttribute("data-phase", "0");
      expect(part(container, "tab")).toHaveAttribute("data-index", "2");
      expect(part(container, "led")?.style.opacity).toBe("1");
      expect(part(container, "travel")).toBeNull();
      expect(
        within(screen.getByRole("button", { name: "Inicio" })).getByText("Inicio"),
      ).toHaveClass("font-semibold");
      advance(79);
      expect(bar()).toHaveAttribute("data-phase", "0");

      // 80 ms: the LED of Inicio drops to 50 % and a light of 44 px runs along the bottom edge.
      advance(1);
      expect(bar()).toHaveAttribute("data-phase", "1");
      expect(part(container, "led")?.style.opacity).toBe("0.5");
      expect(part(container, "led")).toHaveAttribute("data-index", "2");
      expect(part(container, "travel")).toHaveAttribute("x", "92");
      expect(part(container, "travel")).toHaveAttribute("width", "44");
      expect(part(container, "travel")).toHaveAttribute("height", "1.4");
      expect(part(container, "entry")).toBeNull();

      // 160 ms: the light climbs the side of Radar, whose tab is at 60 % with its LED at 50 %.
      advance(80);
      expect(bar()).toHaveAttribute("data-phase", "2");
      expect(part(container, "tab")).toHaveAttribute("data-index", "0");
      expect(part(container, "tab")?.style.opacity).toBe("0.6");
      expect(part(container, "led")).toHaveAttribute("data-index", "0");
      expect(part(container, "led")?.style.opacity).toBe("0.5");
      expect(part(container, "entry")?.getAttribute("d")).toBe("M118 62H87q-11.5 0 -11.5 -11.5V30");
      expect(part(container, "travel")).toBeNull();
      expect(within(screen.getByRole("button", { name: "Radar" })).getByText("Radar")).toHaveClass(
        "font-semibold",
      );

      // 240 ms: Radar is the active tab.
      advance(80);
      expect(bar()).toHaveAttribute("data-phase", "settled");
      expect(part(container, "tab")?.style.opacity).toBe("1");
      expect(part(container, "led")?.style.opacity).toBe("1");
      expect(part(container, "entry")).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    });

    it("eases every step with the curve of the design", () => {
      const { container } = startChange();

      expect(part(container, "tab")?.style.transition).toBe(
        "opacity 80ms cubic-bezier(0.2, 0, 0, 1)",
      );
      expect(part(container, "led")?.style.transition).toBe(
        "opacity 80ms cubic-bezier(0.2, 0, 0, 1)",
      );
    });

    it("runs the light the other way, and enters from the left, when moving right", () => {
      const { container } = startChange("radar");

      advance(80);
      expect(part(container, "travel")).toHaveAttribute("x", "88.4");

      advance(80);
      expect(part(container, "entry")?.getAttribute("d")).toBe(
        "M106.4 62H137.4q11.5 0 11.5 -11.5V30",
      );
    });

    it("cuts straight to the new tab with reduced motion", () => {
      vi.useFakeTimers();
      const view = renderBar({ activeId: "home", reducedMotion: true });

      act(() => {
        view.rerender("radar");
      });

      expect(bar()).toHaveAttribute("data-phase", "settled");
      expect(part(view.container, "tab")).toHaveAttribute("data-index", "0");
      expect(part(view.container, "led")?.style.opacity).toBe("1");
      expect(part(view.container, "travel")).toBeNull();
      expect(part(view.container, "entry")).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    });

    it("follows the browser's request for reduced motion when it is not told", () => {
      stubViewport({ width: 390, reducedMotion: true });
      const onNavigate = vi.fn();
      const view = render(<TabBarLed activeId="home" onNavigate={onNavigate} />);

      view.rerender(<TabBarLed activeId="radar" onNavigate={onNavigate} />);

      expect(bar()).toHaveAttribute("data-phase", "settled");
      expect(part(view.container, "tab")).toHaveAttribute("data-index", "0");
    });

    it("animates when the browser has no request for reduced motion", () => {
      vi.useFakeTimers();
      stubViewport({ width: 390, reducedMotion: false });
      const onNavigate = vi.fn();
      const view = render(<TabBarLed activeId="home" onNavigate={onNavigate} />);

      view.rerender(<TabBarLed activeId="radar" onNavigate={onNavigate} />);

      expect(bar()).toHaveAttribute("data-phase", "0");
    });
  });
});
