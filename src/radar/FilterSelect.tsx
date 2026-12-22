import { ChevronDown } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";

import { SelectMenu, type SelectOption } from "./SelectMenu";

export type { SelectOption } from "./SelectMenu";

interface FilterSelectProps {
  // "Mercado": the chip reads "Mercado · Todos".
  name: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
}

// A chip that opens a menu of text options (the design's Filter Select; the menu is
// `SelectMenu`). A click on the chip, or an arrow key on it, opens the menu; picking an option
// or Escape closes it and returns to the chip.
export function FilterSelect({ name, value, options, onChange }: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const chip = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const selected = options.findIndex((option) => option.value === value);
  // A value that the options do not list (an account from a shared URL) is shown as it is.
  const label = options[selected]?.label ?? value;

  function pick(option: SelectOption) {
    setOpen(false);
    chip.current?.focus();
    onChange(option.value);
  }

  function onChipKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      setOpen(true);
    }
  }

  function close(reason: "escape" | "dismiss") {
    setOpen(false);
    if (reason === "escape") {
      chip.current?.focus();
    }
  }

  return (
    <div ref={root} className="relative">
      {/* 28 px high, as the design: a fixed height, so the line height of the text does not add to it. */}
      <button
        ref={chip}
        type="button"
        // The two spans below are read without the space between them.
        aria-label={`${name} ${label}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          setOpen(!open);
        }}
        onKeyDown={onChipKeyDown}
        className="flex h-7 items-center gap-1.5 rounded-full border border-border bg-surface-hover px-[9px] font-sans text-sm outline-none focus-visible:ring-2 focus-visible:ring-signal"
      >
        <span className="font-normal text-text-muted">{name}</span>
        <span className="font-medium text-text">{label}</span>
        <ChevronDown size={14} aria-hidden="true" className="text-text-muted" />
      </button>
      {open && (
        <SelectMenu
          id={menuId}
          label={name}
          options={options}
          value={value}
          rootRef={root}
          onPick={pick}
          onClose={close}
          className="absolute top-full left-0 mt-2 w-75"
        />
      )}
    </div>
  );
}
