import { ArrowRight, Lightbulb, StickyNote } from "lucide-react";
import { useId, useState, type SubmitEvent } from "react";

import { BottomSheet } from "../shell/BottomSheet";
import { SheetExitButton } from "../shell/SheetExitButton";
import { NOTE_MAX_LENGTH } from "./NoteEditor";
import { TOUCH_AREA_36 } from "./touchArea";

interface NoteSheetProps {
  // "idea": the note of an item that is being saved as an idea. "note": the note of an item
  // that already has a decision.
  mode: "idea" | "note";
  // The title of the item the note is for, or its link when it has none.
  itemTitle: string;
  initialNote: string;
  // `note` is the text without the spaces around it; empty when there is none.
  onSave: (note: string) => void;
  onCancel: () => void;
}

const BUTTON =
  "flex flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 py-2 font-sans text-base font-semibold outline-none focus-visible:ring-2 focus-visible:ring-signal";
const SECONDARY = `${BUTTON} border border-border-strong bg-surface-hover text-text ${TOUCH_AREA_36}`;

// The editor of the note on the narrow screens (the design's Note Sheet), in the place of the
// editor in line of the desktop. Escape, the scrim and "Cancelar" leave the note as it was.
export function NoteSheet({ mode, itemTitle, initialNote, onSave, onCancel }: NoteSheetProps) {
  const [note, setNote] = useState(initialNote);
  const titleId = useId();
  const fieldId = useId();
  const isIdea = mode === "idea";

  function submit(event: SubmitEvent) {
    event.preventDefault();
    onSave(note.trim());
  }

  return (
    <BottomSheet variant="cover" labelledBy={titleId} onClose={onCancel} onScrimClick={onCancel}>
      <form onSubmit={submit} className="flex flex-col gap-3.5 px-5 pt-1 pb-7">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex size-8 flex-none items-center justify-center rounded-full bg-action-soft text-action"
          >
            {isIdea ? <Lightbulb size={16} /> : <StickyNote size={16} />}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 id={titleId} className="font-sans text-md font-semibold text-text">
              {isIdea ? "Guardar como idea" : "Editar nota"}
            </h2>
            <p className="truncate font-sans text-xs text-text-muted">{itemTitle}</p>
          </div>
        </div>
        <label
          htmlFor={fieldId}
          className="font-sans text-xs font-semibold tracking-[1px] text-text-subtle"
        >
          {isIdea ? "NOTA · OPCIONAL" : "NOTA"}
        </label>
        <textarea
          id={fieldId}
          autoFocus
          value={note}
          maxLength={NOTE_MAX_LENGTH}
          placeholder="Por qué te interesa este link"
          onChange={(event) => {
            setNote(event.target.value);
          }}
          className="h-24 resize-none rounded-xl border border-border-input bg-surface-2 px-3.5 py-3 font-sans text-sm text-text outline-none placeholder:text-text-subtle focus-visible:ring-2 focus-visible:ring-signal"
        />
        {isIdea && (
          <p className="font-sans text-xs text-text-muted">La puedes editar después en Ideas.</p>
        )}
        <div className="flex gap-2.5">
          {isIdea ? (
            <button
              type="button"
              onClick={() => {
                onSave("");
              }}
              className={SECONDARY}
            >
              Sin nota
            </button>
          ) : (
            <button type="button" onClick={onCancel} className={SECONDARY}>
              Cancelar
            </button>
          )}
          <button type="submit" className={`${BUTTON} bg-action text-action-fg ${TOUCH_AREA_36}`}>
            {isIdea ? "Guardar idea" : "Guardar nota"}
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
        {isIdea && <SheetExitButton label="Cancelar" onClick={onCancel} />}
      </form>
    </BottomSheet>
  );
}
