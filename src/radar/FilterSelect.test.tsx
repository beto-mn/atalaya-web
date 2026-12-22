import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FilterSelect } from "./FilterSelect";

const OPTIONS = [
  { value: "", label: "Todos" },
  { value: "us", label: "EE. UU." },
  { value: "cn", label: "China" },
  { value: "mx", label: "México" },
];

function renderSelect(value = "") {
  const onChange = vi.fn<(value: string) => void>();
  render(
    <>
      <FilterSelect name="Mercado" value={value} options={OPTIONS} onChange={onChange} />
      <button type="button">Outside</button>
    </>,
  );
  return { onChange, chip: screen.getByRole("button", { name: /^Mercado/ }) };
}

const active = () => screen.getByRole("listbox").getAttribute("aria-activedescendant");
const activeLabel = () => document.getElementById(active() ?? "")?.textContent;

describe("FilterSelect", () => {
  it("is a chip with the name and the selected option, and the menu closed", () => {
    const { chip } = renderSelect("mx");

    expect(chip).toHaveAccessibleName("Mercado México");
    // The name and the value are two texts apart, with no separator, in a chip 28 px high.
    expect(chip.textContent).toBe("MercadoMéxico");
    expect(chip).toHaveClass("h-7");
    expect(chip).toHaveAttribute("aria-haspopup", "listbox");
    expect(chip).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("shows a value that is not among the options as it is", () => {
    const { chip } = renderSelect("Cuenta Ejemplo");

    expect(chip).toHaveAccessibleName("Mercado Cuenta Ejemplo");
  });

  it("opens a listbox with the options, the selected one marked, and the focus inside", async () => {
    const { chip } = renderSelect("cn");
    const user = userEvent.setup();

    await user.click(chip);

    expect(chip).toHaveAttribute("aria-expanded", "true");
    const listbox = screen.getByRole("listbox", { name: "Mercado" });
    expect(listbox).toHaveFocus();
    expect(chip).toHaveAttribute("aria-controls", listbox.id);
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(
      OPTIONS.map((option) => option.label),
    );
    expect(screen.getByRole("option", { name: "China" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: "México" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    expect(activeLabel()).toBe("China");
  });

  it("picks an option with a click, closes and goes back to the chip", async () => {
    const { chip, onChange } = renderSelect();
    const user = userEvent.setup();
    await user.click(chip);

    await user.click(screen.getByRole("option", { name: "México" }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith("mx");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(chip).toHaveFocus();
  });

  it("opens with the arrow keys, moves with them, Home and End, and picks with Enter", async () => {
    const { chip, onChange } = renderSelect();
    const user = userEvent.setup();
    chip.focus();

    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("listbox")).toHaveFocus();
    expect(activeLabel()).toBe("Todos");
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(activeLabel()).toBe("China");
    await user.keyboard("{ArrowUp}");
    expect(activeLabel()).toBe("EE. UU.");
    await user.keyboard("{End}");
    expect(activeLabel()).toBe("México");
    await user.keyboard("{ArrowDown}");
    expect(activeLabel()).toBe("México");
    await user.keyboard("{Home}");
    expect(activeLabel()).toBe("Todos");
    await user.keyboard("{ArrowDown}{Enter}");

    expect(onChange).toHaveBeenCalledExactlyOnceWith("us");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(chip).toHaveFocus();
  });

  it("picks with Space", async () => {
    const { chip, onChange } = renderSelect();
    const user = userEvent.setup();
    chip.focus();

    await user.keyboard("{ArrowDown}{ArrowDown} ");

    expect(onChange).toHaveBeenCalledExactlyOnceWith("us");
  });

  it("closes with Escape, back on the chip, and changes nothing", async () => {
    const { chip, onChange } = renderSelect();
    const user = userEvent.setup();
    await user.click(chip);

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(chip).toHaveAttribute("aria-expanded", "false");
    expect(chip).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("closes with a click outside and changes nothing", async () => {
    const { chip, onChange } = renderSelect();
    const user = userEvent.setup();
    await user.click(chip);

    await user.click(screen.getByRole("button", { name: "Outside" }));

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("closes with the chip, and with Tab", async () => {
    const { chip } = renderSelect();
    const user = userEvent.setup();

    await user.click(chip);
    await user.click(chip);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    await user.click(chip);
    await user.tab();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});
