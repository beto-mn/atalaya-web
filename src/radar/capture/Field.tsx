import type { ReactNode } from "react";

interface FieldProps {
  // The id of the control: the label points to it, and `${id}-hint` is its description.
  id: string;
  label: string;
  // The help under the field, or the error that takes its place.
  hint: string;
  error?: string;
  // To the right of the help line (the counter of the note).
  aside?: ReactNode;
  children: ReactNode;
}

// A label, its control and the line of help below, which turns into the error of the field.
export function Field({ id, label, hint, error, aside, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-sans text-sm font-medium text-text-muted">
        {label}
      </label>
      {children}
      <div className="flex justify-between gap-2 font-sans text-xs">
        <span
          id={`${id}-hint`}
          className={error === undefined ? "text-text-subtle" : "text-danger"}
        >
          {error ?? hint}
        </span>
        {aside}
      </div>
    </div>
  );
}
