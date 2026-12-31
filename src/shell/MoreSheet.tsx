import { useId } from "react";

import { BottomSheet } from "./BottomSheet";
import { MODULES, VERSION_LABEL } from "./modules";

const SOON_MODULES = MODULES.filter((module) => "soon" in module);

// The "Más" sheet of the tab bar: the modules that do not exist yet, and the version.
export function MoreSheet({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  return (
    <BottomSheet variant="solid" labelledBy={titleId} onClose={onClose} onScrimClick={onClose}>
      <div className="flex flex-col gap-1.5 px-4 pb-6">
        <h2
          id={titleId}
          className="font-sans text-xs font-semibold tracking-[1px] text-text-subtle"
        >
          MÓDULOS
        </h2>
        <ul className="flex flex-col gap-1.5">
          {SOON_MODULES.map(({ id, label, icon: Icon }) => (
            <li
              key={id}
              className="flex items-center gap-2.5 rounded-md px-2.5 py-[9px] text-text-subtle"
            >
              <Icon size={16} aria-hidden="true" />
              <span className="font-sans text-md">{label}</span>
              <span className="ml-auto font-mono text-xs">Próximamente</span>
            </li>
          ))}
        </ul>
        <span className="pt-3 font-mono text-xs text-text-subtle">{VERSION_LABEL}</span>
        {/* The tab bar stays usable with a pointer, but a screen reader on a touch screen cannot
            reach it while the sheet is modal: this is its way out. */}
        <button
          type="button"
          onClick={onClose}
          className="sr-only focus-visible:not-sr-only focus-visible:self-start focus-visible:rounded-full focus-visible:px-3 focus-visible:py-1.5 focus-visible:font-sans focus-visible:text-sm focus-visible:text-text focus-visible:ring-2 focus-visible:ring-signal focus-visible:outline-none"
        >
          Cerrar
        </button>
      </div>
    </BottomSheet>
  );
}
