import { ChevronDown } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";

import { MANUAL_PLATFORMS, type ManualPlatform } from "../../api/radar";
import { oneOf } from "../filters";
import { platformName } from "../format";
import { PlatformMark } from "../PlatformMark";
import { SelectMenu, type SelectOption } from "../SelectMenu";
import type { CaptureLayout } from "./captureStatus";
import { FIELD_HEIGHT, fieldLook } from "./fieldStyles";

const OPTIONS: SelectOption[] = MANUAL_PLATFORMS.map((platform) => ({
  value: platform,
  label: platformName(platform),
  icon: <PlatformMark platform={platform} />,
}));

interface PlatformSelectProps {
  // The id of the trigger, which the label of the field points to.
  id: string;
  layout: CaptureLayout;
  value: ManualPlatform | undefined;
  disabled: boolean;
  invalid: boolean;
  onChange: (platform: ManualPlatform) => void;
}

// The platform of the capture: a closed list of the five that have no API, with the mark of each
// (the design's Select, and its Select Menu as wide as the field and 6 px below it).
export function PlatformSelect({
  id,
  layout,
  value,
  disabled,
  invalid,
  onChange,
}: PlatformSelectProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  function pick(option: SelectOption) {
    setOpen(false);
    trigger.current?.focus();
    const platform = oneOf(MANUAL_PLATFORMS, option.value);
    if (platform !== undefined) {
      onChange(platform);
    }
  }

  function close(reason: "escape" | "dismiss") {
    setOpen(false);
    if (reason === "escape") {
      trigger.current?.focus();
    }
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      setOpen(true);
    }
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-invalid={invalid}
        aria-describedby={`${id}-hint`}
        onClick={() => {
          setOpen(!open);
        }}
        onKeyDown={onTriggerKeyDown}
        className={`${fieldLook(invalid)} ${FIELD_HEIGHT[layout]} flex items-center gap-2 px-3 text-left`}
      >
        {value !== undefined && <PlatformMark platform={value} />}
        <span className={`flex-1 ${value === undefined ? "text-text-subtle" : ""}`}>
          {value === undefined ? "Elige una plataforma" : platformName(value)}
        </span>
        <ChevronDown size={14} aria-hidden="true" className="text-text-muted" />
      </button>
      {open && (
        <SelectMenu
          id={menuId}
          label="Plataforma"
          options={OPTIONS}
          value={value ?? ""}
          rootRef={root}
          onPick={pick}
          onClose={close}
          className="absolute top-full left-0 mt-1.5 w-full"
        />
      )}
    </div>
  );
}
