import { Compass } from "lucide-react";
import { useId } from "react";

import { BottomSheet } from "../shell/BottomSheet";
import { TOUCH_AREA_36 } from "./touchArea";
import { HELP_FOOTNOTE, HELP_PARAGRAPHS, HELP_TITLE } from "./scoreHelpText";

// The help on the score of the narrow screens: the text of the popover of the desktop, in a
// sheet from the bottom that is closed with "Entendido".
export function ScoreHelpSheet({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  return (
    <BottomSheet variant="cover" labelledBy={titleId} onClose={onClose} onScrimClick={onClose}>
      <div className="flex flex-col gap-3.5 px-5 pb-7">
        <div className="flex items-center gap-2">
          <Compass size={18} aria-hidden="true" className="flex-none text-action" />
          <h2 id={titleId} className="font-sans text-lg font-semibold text-text">
            {HELP_TITLE}
          </h2>
        </div>
        {HELP_PARAGRAPHS.map((paragraph) => (
          <p key={paragraph} className="font-sans text-sm text-text-muted">
            {paragraph}
          </p>
        ))}
        <p className="font-sans text-sm text-text-subtle">{HELP_FOOTNOTE}</p>
        <button
          type="button"
          onClick={onClose}
          className={`rounded-full border border-border-strong bg-surface-hover px-3.5 py-2 font-sans text-base font-semibold text-text outline-none focus-visible:ring-2 focus-visible:ring-signal ${TOUCH_AREA_36}`}
        >
          Entendido
        </button>
      </div>
    </BottomSheet>
  );
}
