import { Check } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";

export interface SelectOption {
  value: string;
  label: string;
  // Drawn before the label; the option is named by its label alone.
  icon?: ReactNode;
}

interface SelectMenuProps {
  id: string;
  // The name of the listbox.
  label: string;
  options: readonly SelectOption[];
  value: string;
  // The element that holds the trigger and the menu: a click inside it does not close the menu.
  rootRef: RefObject<HTMLElement | null>;
  onPick: (option: SelectOption) => void;
  // "escape": the owner gives the focus back to its trigger. "dismiss": a click outside or Tab.
  onClose: (reason: "escape" | "dismiss") => void;
  // Where the menu goes and how wide it is.
  className: string;
}

// The menu of a select (the design's Select Menu), shown while it is open: a listbox with the
// focus inside it. Arrows, Home and End move, Enter and Space pick, Escape and Tab close it, and
// so does a click outside. Its glass is CSS only: the lists and the menus never use WebGL.
export function SelectMenu({
  id,
  label,
  options,
  value,
  rootRef,
  onPick,
  onClose,
  className,
}: SelectMenuProps) {
  const selected = options.findIndex((option) => option.value === value);
  const [active, setActive] = useState(Math.max(selected, 0));
  const listbox = useRef<HTMLUListElement>(null);

  // Reads the latest `onClose` without making the listener below start again on every render.
  const dismiss = useEffectEvent(() => {
    onClose("dismiss");
  });

  useEffect(() => {
    listbox.current?.focus();
  }, []);

  // A menu with a height of its own scrolls to keep the active option in view. The menus that fit
  // do not scroll, and nothing outside the listbox moves.
  useEffect(() => {
    const list = listbox.current;
    const option = list?.children[active];
    if (list === null || option === undefined || list.scrollHeight <= list.clientHeight) {
      return;
    }
    const listRect = list.getBoundingClientRect();
    const optionRect = option.getBoundingClientRect();
    if (optionRect.top < listRect.top) {
      list.scrollTop -= listRect.top - optionRect.top;
    } else if (optionRect.bottom > listRect.bottom) {
      list.scrollTop += optionRect.bottom - listRect.bottom;
    }
  }, [active]);

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        dismiss();
      }
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
    };
  }, [rootRef]);

  function onKeyDown(event: KeyboardEvent<HTMLUListElement>) {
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
        onPick(option);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose("escape");
    } else if (event.key === "Tab") {
      onClose("dismiss");
    }
  }

  return (
    <ul
      ref={listbox}
      id={id}
      role="listbox"
      aria-label={label}
      tabIndex={-1}
      aria-activedescendant={`${id}-${String(active)}`}
      onKeyDown={onKeyDown}
      className={`z-41 flex flex-col gap-0.5 rounded-lg border border-glass-edge bg-surface-glass p-1.5 shadow-[0_18px_36px_var(--glass-shadow),inset_0_1px_0_var(--highlight)] backdrop-blur-[24px] outline-none ${className}`}
    >
      {options.map((option, index) => (
        <li
          key={option.value}
          id={`${id}-${String(index)}`}
          role="option"
          aria-selected={index === selected}
          onClick={() => {
            onPick(option);
          }}
          className={`flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 font-sans text-base ${
            index === selected ? "bg-action-soft text-text" : "text-text-muted"
          } ${index === active ? "ring-1 ring-signal" : ""}`}
        >
          {option.icon !== undefined && <span aria-hidden="true">{option.icon}</span>}
          <span className="flex-1">{option.label}</span>
          {index === selected && <Check size={14} aria-hidden="true" className="text-action" />}
        </li>
      ))}
    </ul>
  );
}
