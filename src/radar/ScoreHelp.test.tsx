import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { HTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubViewport } from "../shell/testViewport";
import { ScoreHelp } from "./ScoreHelp";
import { element } from "../testElement";

// The WebGL glass needs a GPU that jsdom does not have. As in the glass bar's tests, only that
// third-party boundary is replaced, by a box that shows the props it gets.
interface GlassStubProps extends HTMLAttributes<HTMLDivElement> {
  material: string;
  tint: number;
  blur: number;
}

vi.mock("@/components/liquid-glass/glass-card", () => ({
  GlassCard: ({ material, tint, blur, children, ...rest }: GlassStubProps) => (
    <div
      data-testid="webgl-glass"
      data-material={material}
      data-tint={tint}
      data-blur={blur}
      {...rest}
    >
      {children}
    </div>
  ),
}));

const TITLE = "Es una guía, no una predicción";

// The probe of the shell asks the canvas for a WebGL2 context: a stub gives it one or none.
function stubWebGl2(available: boolean) {
  const context = { getExtension: () => null };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((id: string) =>
    available && id === "webgl2" ? context : null) as HTMLCanvasElement["getContext"]);
}

const button = () => screen.getByRole("button", { name: "Cómo leer el puntaje" });
const popover = () => screen.getByRole("region", { name: TITLE });

function renderHelp() {
  stubWebGl2(false);
  render(
    <div>
      <ScoreHelp />
      <p>Another part of the page</p>
    </div>,
  );
  return userEvent.setup();
}

describe("ScoreHelp", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is closed at first: a button that says it is collapsed", () => {
    renderHelp();

    expect(button()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
  });

  it("opens when the info button is pressed, with the texts of the design", async () => {
    const user = renderHelp();

    await user.click(button());

    expect(button()).toHaveAttribute("aria-expanded", "true");
    expect(button()).toHaveAttribute("aria-controls", popover().id);
    const help = within(popover());
    expect(help.getByRole("heading", { name: TITLE })).toBeInTheDocument();
    expect(
      help.getByText(
        "El puntaje (0–100) ordena por relevancia para tu marca (la da la IA) y por señales que calcula el código: qué pegó, interacción, constancia de la cuenta y frescura. No dice qué te va a funcionar.",
      ),
    ).toBeInTheDocument();
    expect(
      help.getByText("Sin datos de desempeño: solo cuentan la relevancia y la frescura."),
    ).toBeInTheDocument();
    expect(
      help.getByText("Los pesos se ajustan más adelante con tus métricas."),
    ).toBeInTheDocument();
  });

  it("closes when the button is pressed again", async () => {
    const user = renderHelp();
    await user.click(button());

    await user.click(button());

    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
    expect(button()).toHaveAttribute("aria-expanded", "false");
  });

  it("closes with Escape", async () => {
    const user = renderHelp();
    await user.click(button());

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
    expect(button()).toHaveAttribute("aria-expanded", "false");
  });

  it("closes with a click outside, and stays open with a click inside", async () => {
    const user = renderHelp();
    await user.click(button());

    await user.click(
      within(popover()).getByText("Los pesos se ajustan más adelante con tus métricas."),
    );
    expect(screen.getByRole("region", { name: TITLE })).toBeInTheDocument();

    await user.click(screen.getByText("Another part of the page"));
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
  });

  it("draws the CSS glass of the design when the browser has no WebGL2", async () => {
    const user = renderHelp();

    await user.click(button());

    expect(popover()).toHaveClass(
      "w-80",
      "rounded-xl",
      "p-4",
      "bg-surface-glass",
      "backdrop-blur-[8px]",
    );
    // It floats over the row: a `relative` class would win over `absolute` and push the line down.
    expect(popover()).toHaveClass("absolute");
    expect(popover()).not.toHaveClass("relative");
    // Centered under the info button: its left edge at the button's center, shifted back half its width.
    expect(popover()).toHaveClass("top-full", "mt-4", "left-1/2", "-translate-x-1/2");
    expect(popover()).not.toHaveClass("left-0");
    expect(screen.queryByTestId("webgl-glass")).not.toBeInTheDocument();
  });

  it("draws the card of Liquid Glass, 70 % tinted and frosted 8 px, when the browser has WebGL2", async () => {
    stubWebGl2(true);
    const user = userEvent.setup();
    render(<ScoreHelp />);

    await user.click(button());

    expect(screen.getByTestId("webgl-glass")).toBe(popover());
    expect(popover()).toHaveAttribute("data-material", "clear");
    expect(popover()).toHaveAttribute("data-tint", "0.7");
    expect(popover()).toHaveAttribute("data-blur", "8");
    expect(popover()).toHaveClass("absolute", "w-80", "rounded-xl", "p-4");
    expect(popover()).toHaveClass("top-full", "mt-4", "left-1/2", "-translate-x-1/2");
  });

  describe("below 768 px", () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    function renderNarrow() {
      stubViewport({ width: 390 });
      return renderHelp();
    }

    const sheet = () => screen.getByRole("dialog", { name: TITLE });

    it("opens a sheet instead of the popover, with the texts of the popover", async () => {
      const user = renderNarrow();

      await user.click(button());

      expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
      expect(sheet()).toHaveAttribute("aria-modal", "true");
      expect(button()).toHaveAttribute("aria-expanded", "true");
      const help = within(sheet());
      expect(help.getByRole("heading", { name: TITLE })).toBeInTheDocument();
      expect(help.getByText(/^El puntaje \(0–100\) ordena por relevancia/)).toBeInTheDocument();
      expect(
        help.getByText("Sin datos de desempeño: solo cuentan la relevancia y la frescura."),
      ).toBeInTheDocument();
      expect(
        help.getByText("Los pesos se ajustan más adelante con tus métricas."),
      ).toBeInTheDocument();
    });

    it("is the cover sheet of 28 px corners over the whole screen, with a grabber", async () => {
      const user = renderNarrow();

      await user.click(button());

      expect(sheet()).toHaveClass("rounded-t-[28px]", "bg-surface");
      expect(sheet().parentElement).toHaveClass("fixed", "inset-0", "z-50", "bg-scrim");
      expect(sheet().querySelector('[data-part="handle"]')).not.toBeNull();
    });

    it("closes with Entendido and gives the focus back to the button", async () => {
      const user = renderNarrow();
      await user.click(button());

      await user.click(within(sheet()).getByRole("button", { name: "Entendido" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(button()).toHaveAttribute("aria-expanded", "false");
      expect(button()).toHaveFocus();
    });

    it("closes with Escape and with a tap on the scrim", async () => {
      const user = renderNarrow();
      await user.click(button());
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await user.click(button());
      await user.click(element(sheet().parentElement));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("stays open with a tap inside the sheet", async () => {
      const user = renderNarrow();
      await user.click(button());

      await user.click(
        within(sheet()).getByText(
          "Sin datos de desempeño: solo cuentan la relevancia y la frescura.",
        ),
      );

      expect(sheet()).toBeInTheDocument();
    });
  });
});
