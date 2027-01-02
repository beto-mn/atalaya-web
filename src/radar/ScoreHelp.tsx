import { Compass, Info } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { GlassCard } from "@/components/liquid-glass/glass-card";

import { GlassEdge } from "../shell/GlassBar";
import { shouldUseWebGlass } from "../shell/capabilities";
import { useNarrowViewport } from "../shell/useNarrowViewport";
import { ScoreHelpSheet } from "./ScoreHelpSheet";
import { HELP_FOOTNOTE, HELP_PARAGRAPHS, HELP_TITLE } from "./scoreHelpText";
import { TOUCH_AREA_GLYPH } from "./touchArea";

// Glass of the design's tooltip: 70 % of the surface, a 8 px frost.
const GLASS_TINT = 0.7;
const GLASS_BLUR = 8;
// Centered under the info button, about 12 px below the line (the button is 14 px in a line of 18 to 22).
const POPOVER =
  "absolute top-full left-1/2 z-41 mt-4 flex w-80 -translate-x-1/2 flex-col gap-2 rounded-xl p-4 text-left";

function HelpText({ titleId }: { titleId: string }) {
  return (
    <>
      <div className="flex items-center gap-2">
        <Compass size={14} aria-hidden="true" className="flex-none text-action" />
        <h4 id={titleId} className="font-sans text-md font-semibold text-text">
          {HELP_TITLE}
        </h4>
      </div>
      {HELP_PARAGRAPHS.map((paragraph) => (
        <p key={paragraph} className="font-sans text-sm text-text">
          {paragraph}
        </p>
      ))}
      <p className="font-sans text-xs text-text-subtle">{HELP_FOOTNOTE}</p>
    </>
  );
}

// The glass of the shell: WebGL when the browser can draw it, the CSS look otherwise.
function HelpGlass({ id, webGl }: { id: string; webGl: boolean }) {
  const titleId = `${id}-title`;
  const common = { id, role: "region", "aria-labelledby": titleId };
  if (webGl) {
    return (
      <GlassCard
        material="clear"
        tint={GLASS_TINT}
        blur={GLASS_BLUR}
        className={`${POPOVER} border-0!`}
        {...common}
      >
        <GlassEdge />
        <HelpText titleId={titleId} />
      </GlassCard>
    );
  }
  return (
    <div className={`${POPOVER} isolate bg-surface-glass backdrop-blur-[8px]`} {...common}>
      <GlassEdge />
      <HelpText titleId={titleId} />
    </div>
  );
}

// The `info` button of an item's priority line. It opens the explanation of the score: over a
// glass card, where Escape and a click outside close it, or, below 768 px, in a sheet from the
// bottom that closes with "Entendido".
export function ScoreHelp() {
  const [open, setOpen] = useState(false);
  const [webGl] = useState(() => shouldUseWebGlass());
  const narrow = useNarrowViewport();
  const root = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    // The sheet closes itself.
    if (!open || narrow) {
      return;
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    function closeOnOutsideClick(event: MouseEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("mousedown", closeOnOutsideClick);
    };
  }, [open, narrow]);

  return (
    <div ref={root} className="relative flex flex-none">
      <button
        type="button"
        aria-label="Cómo leer el puntaje"
        aria-expanded={open}
        aria-controls={open && !narrow ? id : undefined}
        onClick={() => {
          setOpen(!open);
        }}
        className={`flex text-text-subtle outline-none focus-visible:ring-2 focus-visible:ring-signal ${TOUCH_AREA_GLYPH}`}
      >
        <Info size={14} aria-hidden="true" />
      </button>
      {open &&
        (narrow ? (
          // Out of the card: a dimmed card (a discarded item) would dim the sheet and hold it under
          // the tab bar.
          createPortal(
            <ScoreHelpSheet
              onClose={() => {
                setOpen(false);
              }}
            />,
            document.body,
          )
        ) : (
          <HelpGlass id={id} webGl={webGl} />
        ))}
    </div>
  );
}
