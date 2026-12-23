import { NOTE_MAX_LENGTH } from "../NoteEditor";
import type { CaptureLayout } from "./captureStatus";
import { Field } from "./Field";
import { fieldLook } from "./fieldStyles";

const NOTE_HEIGHT: Record<CaptureLayout, string> = { dialog: "h-22", sheet: "h-24" };

interface NoteFieldProps {
  id: string;
  layout: CaptureLayout;
  value: string;
  disabled: boolean;
  onChange: (note: string) => void;
}

// The note of the capture (the design's Note Field): optional, up to 2000 characters, with the
// count in mono.
export function NoteField({ id, layout, value, disabled, onChange }: NoteFieldProps) {
  return (
    <Field
      id={id}
      label="Nota (opcional)"
      hint={`Hasta ${String(NOTE_MAX_LENGTH)} caracteres`}
      aside={
        <span className="font-mono text-text-subtle">
          {value.length} / {NOTE_MAX_LENGTH}
        </span>
      }
    >
      <textarea
        id={id}
        value={value}
        disabled={disabled}
        maxLength={NOTE_MAX_LENGTH}
        placeholder="Por qué te interesa este link"
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className={`${fieldLook(false)} ${NOTE_HEIGHT[layout]} resize-none px-3 py-2.5`}
      />
    </Field>
  );
}
