import { render, screen } from "@testing-library/react";
import type { HTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CaptureDialog } from "./CaptureDialog";
import type { CaptureStatus } from "./captureStatus";

// The WebGL glass needs a GPU that jsdom does not have. It is a third-party boundary, so the
// test replaces only it with a box that shows the props the dialog gives it.
interface GlassStubProps extends HTMLAttributes<HTMLDivElement> {
  material: string;
  blur: number;
  optics: object;
}

vi.mock("@/components/liquid-glass/glass-card", () => ({
  GlassCard: ({ material, blur, optics, children, ...rest }: GlassStubProps) => (
    <div
      data-testid="webgl-glass"
      data-material={material}
      data-blur={blur}
      data-optics={JSON.stringify(optics)}
      {...rest}
    >
      {children}
    </div>
  ),
}));

function renderDialog(glass: boolean | undefined, status: CaptureStatus = "idle") {
  render(
    <CaptureDialog status={status} titleId="title" glass={glass}>
      <h2 id="title">Capturar link</h2>
    </CaptureDialog>,
  );
}

const led = () => screen.getByRole("dialog").querySelector('[data-part="led"]');

describe("CaptureDialog", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("draws the CSS glass: 440 wide, the glass fill and a 24 px frost, with the edge and the shadow", () => {
    renderDialog(false);

    const dialog = screen.getByRole("dialog", { name: "Capturar link" });
    expect(screen.queryByTestId("webgl-glass")).not.toBeInTheDocument();
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveClass("w-110", "p-6", "gap-5", "rounded-xl");
    expect(dialog).toHaveClass("bg-surface-glass", "backdrop-blur-[24px]");
    expect(dialog.querySelector('[data-part="edge"]')).toHaveClass(
      "border",
      "border-border-strong",
    );
    expect(dialog.querySelector('[data-part="shadow"]')).toHaveClass(
      "shadow-[0_20px_60px_var(--shadow)]",
      "-z-2",
    );
  });

  it("asks the WebGL glass for clear glass with a 24 px frost, and keeps the edge and the shadow off the host", () => {
    renderDialog(true);

    const host = screen.getByTestId("webgl-glass");
    expect(host).toHaveAttribute("role", "dialog");
    expect(host).toHaveAttribute("aria-labelledby", "title");
    expect(host).toHaveAttribute("data-material", "clear");
    expect(host).toHaveAttribute("data-blur", "24");
    expect(JSON.parse(host.dataset.optics ?? "")).toEqual({
      borderAlpha: 0,
      outlineAlpha: 0,
      saturation: 1,
    });
    // The glass removes the host's fill, border, shadow and backdrop-filter.
    expect(host.className).not.toMatch(/shadow|bg-surface|backdrop|border-border/);
    expect(host).toHaveClass("border-0!", "w-110", "rounded-xl");
    expect(host.querySelector('[data-part="edge"]')).toHaveClass("border-border-strong");
    expect(host.querySelector('[data-part="shadow"]')).toHaveClass(
      "shadow-[0_20px_60px_var(--shadow)]",
    );
    expect(host.querySelector('[data-part="led"]')?.parentElement).toBe(host);
  });

  it.each([
    ["idle", "bg-action"],
    ["sending", "bg-action"],
    ["validation", "bg-danger"],
    ["rejected", "bg-danger"],
    ["network", "bg-danger"],
    ["duplicate", "bg-signal"],
  ] as const)("draws the 96 x 1 line in the color of the state %s", (status, color) => {
    renderDialog(false, status);

    expect(led()).toHaveClass("h-px", "w-24", color);
  });

  describe("choosing the look from the browser", () => {
    function stubBrowser({ webgl2, reducedMotion }: { webgl2: boolean; reducedMotion: boolean }) {
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
        webgl2 ? ({ getExtension: () => null } as unknown as RenderingContext) : null,
      );
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: reducedMotion && query === "(prefers-reduced-motion: reduce)",
      }));
      renderDialog(undefined);
    }

    it("uses the WebGL glass with WebGL2 and full motion", () => {
      stubBrowser({ webgl2: true, reducedMotion: false });

      expect(screen.getByTestId("webgl-glass")).toBeInTheDocument();
    });

    it("uses the CSS glass with reduced motion, even with WebGL2", () => {
      stubBrowser({ webgl2: true, reducedMotion: true });

      expect(screen.queryByTestId("webgl-glass")).not.toBeInTheDocument();
    });

    it("uses the CSS glass without WebGL2", () => {
      stubBrowser({ webgl2: false, reducedMotion: false });

      expect(screen.queryByTestId("webgl-glass")).not.toBeInTheDocument();
    });
  });
});
