import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  // "Mercado": the chip reads "Mercado · Todos".
  name: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
}

// A chip that opens a menu of text options (the design's Filter Select and Select Menu). The
// menu is a listbox with the focus inside it: arrows, Home and End move, Enter and Space pick,
// Escape closes and returns to the chip, and a click outside or Tab closes it. Its glass is CSS
// only: the lists and the menus never use WebGL.
export function FilterSelect({ name, value, options, onChange }: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const chip = useRef<HTMLButtonElement>(null);
  const listbox = useRef<HTMLUListElement>(null);
  const menuId = useId();
  const selected = options.findIndex((option) => option.value === value);
  // A value that the options do not list (an account from a shared URL) is shown as it is.
  const label = options[selected]?.label ?? value;

  useEffect(() => {
    if (!open) {
      return;
    }
    listbox.current?.focus();
    function closeOnOutsideClick(event: MouseEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
    };
  }, [open]);

  function openMenu() {
    setActive(Math.max(selected, 0));
    setOpen(true);
  }

  function pick(option: SelectOption) {
    setOpen(false);
    chip.current?.focus();
    onChange(option.value);
  }

  function onChipKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      openMenu();
    }
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    const last = options.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
    };
    const move = moves[event.key];
    if (move !== undefined) {
      event.preventDefault();
      setActive(move);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const option = options[active];
      if (option !== undefined) {
        pick(option);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      chip.current?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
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
          if (open) {
            setOpen(false);
          } else {
            openMenu();
          }
        }}
        onKeyDown={onChipKeyDown}
        className="flex h-7 items-center gap-1.5 rounded-full border border-border bg-surface-hover px-[9px] font-sans text-sm outline-none focus-visible:ring-2 focus-visible:ring-signal"
      >
        <span className="font-normal text-text-muted">{name}</span>
        <span className="font-medium text-text">{label}</span>
        <ChevronDown size={14} aria-hidden="true" className="text-text-muted" />
      </button>
      {open && (
        <ul
          ref={listbox}
          id={menuId}
          role="listbox"
          aria-label={name}
          tabIndex={-1}
          aria-activedescendant={`${menuId}-${String(active)}`}
          onKeyDown={onMenuKeyDown}
          className="absolute top-full left-0 z-30 mt-2 flex w-75 flex-col gap-0.5 rounded-lg border border-glass-edge bg-surface-glass p-1.5 shadow-[0_18px_36px_var(--glass-shadow),inset_0_1px_0_var(--highlight)] backdrop-blur-[24px] outline-none"
        >
          {options.map((option, index) => (
            <li
              key={option.value}
              id={`${menuId}-${String(index)}`}
              role="option"
              aria-selected={index === selected}
              onClick={() => {
                pick(option);
              }}
              className={`flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 font-sans text-base ${
                index === selected ? "bg-action-soft text-text" : "text-text-muted"
              } ${index === active ? "ring-1 ring-signal" : ""}`}
            >
              <span className="flex-1">{option.label}</span>
              {index === selected && <Check size={14} aria-hidden="true" className="text-action" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
