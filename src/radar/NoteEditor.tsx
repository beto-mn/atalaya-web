import { useId, useState, type KeyboardEvent, type SubmitEvent } from "react";

// What core accepts as a note (`NOTE_MAX_LENGTH` in its radar API).
export const NOTE_MAX_LENGTH = 2000;

interface NoteEditorProps {
  // "idea": the note of an item that is being saved as an idea. "note": the note of an item
  // that already has a decision.
  mode: "idea" | "note";
  initialNote: string;
  // `note` is the text without the spaces around it; empty when there is none.
  onSave: (note: string) => void;
  onCancel: () => void;
}

const BUTTON =
  "rounded-full px-4 py-2 font-sans text-md font-medium outline-none focus-visible:ring-2 focus-visible:ring-signal";
const SECONDARY = `${BUTTON} border border-border bg-surface-hover text-text`;

// The editor of the note, in line under the row of its item (the design's Note Editor).
export function NoteEditor({ mode, initialNote, onSave, onCancel }: NoteEditorProps) {
  const [note, setNote] = useState(initialNote);
  const fieldId = useId();
  const isIdea = mode === "idea";

  function submit(event: SubmitEvent) {
    event.preventDefault();
    onSave(note.trim());
  }

  function cancelOnEscape(event: KeyboardEvent) {
    if (event.key === "Escape") {
      onCancel();
    }
  }

  return (
    <form
      aria-label={isIdea ? "Guardar como idea" : "Editar nota"}
      onSubmit={submit}
      onKeyDown={cancelOnEscape}
      className="flex flex-col gap-3 rounded-[20px] border border-action bg-surface px-5 py-4"
    >
      <p className="font-sans text-md font-semibold text-text">
        {isIdea ? "Guardar como idea" : "Editar nota"}
        {isIdea && (
          <span className="font-normal text-text-muted">
            {" "}
            · nota opcional, la puedes editar después en Ideas
          </span>
        )}
      </p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={fieldId} className="font-sans text-sm font-medium text-text-muted">
          Nota (opcional)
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
          className="h-22 resize-none rounded-md border border-border-input bg-surface-2 px-3 py-2.5 font-sans text-base text-text outline-none placeholder:text-text-subtle focus-visible:ring-2 focus-visible:ring-signal"
        />
        <div className="flex justify-between font-sans text-xs text-text-subtle">
          <span>Hasta {NOTE_MAX_LENGTH} caracteres</span>
          <span className="font-mono">
            {note.length} / {NOTE_MAX_LENGTH}
          </span>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={SECONDARY}>
          Cancelar
        </button>
        {isIdea && (
          <button
            type="button"
            onClick={() => {
              onSave("");
            }}
            className={SECONDARY}
          >
            Guardar sin nota
          </button>
        )}
        <button type="submit" className={`${BUTTON} bg-action text-action-fg`}>
          {isIdea ? "Guardar idea" : "Guardar nota"}
        </button>
      </div>
    </form>
  );
}
