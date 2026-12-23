import { ArrowRight, LoaderCircle, RotateCw, X } from "lucide-react";
import { useId, type SubmitEvent } from "react";

import { CaptureAlert } from "./CaptureAlert";
import { failureOfStatus, type CaptureLayout, type CaptureStatus } from "./captureStatus";
import { Field } from "./Field";
import { FIELD_HEIGHT, fieldLook } from "./fieldStyles";
import { NoteField } from "./NoteField";
import { PlatformSelect } from "./PlatformSelect";
import type { CaptureErrors, CaptureValues } from "./validation";

// The parts that change between the dialog and the sheet. Dialog: the header, the body (gap 16)
// and the footer (gap 8, to the right) are 20 apart, inside the dialog's own padding. Sheet: each
// part has its own padding, a divider goes over the footer, and the buttons are stacked, across
// the width, with the primary one on top.
const LAYOUT: Record<
  CaptureLayout,
  { form: string; header: string; body: string; footer: string; button: string }
> = {
  dialog: {
    form: "flex flex-col gap-5",
    header: "",
    body: "flex flex-col gap-4",
    footer: "flex justify-end gap-2",
    button: "px-3.5 py-2",
  },
  sheet: {
    form: "flex flex-col",
    header: "pt-1.5 pr-3 pb-1.5 pl-5",
    body: "flex flex-col gap-4 px-5 pt-3 pb-5",
    footer: "flex flex-col-reverse gap-2 px-5 pt-3 pb-7",
    button: "w-full justify-center px-3.5 py-[11px]",
  },
};

const BUTTON =
  "flex items-center gap-1.5 rounded-full font-sans text-base font-semibold outline-none focus-visible:ring-2 focus-visible:ring-signal disabled:opacity-60";
const PRIMARY = `${BUTTON} bg-action text-action-fg shadow-[0_0_16px_var(--action-glow)]`;
const GHOST = `${BUTTON} text-text-muted`;

function PrimaryLabel({ status }: { status: CaptureStatus }) {
  if (status === "sending") {
    return (
      <>
        <LoaderCircle size={14} aria-hidden="true" className="animate-spin" />
        Capturando…
      </>
    );
  }
  if (status === "network") {
    return (
      <>
        Reintentar
        <RotateCw size={14} aria-hidden="true" />
      </>
    );
  }
  return (
    <>
      Capturar link
      <ArrowRight size={14} aria-hidden="true" />
    </>
  );
}

interface CaptureFormProps {
  layout: CaptureLayout;
  // The id of the title, which the container names itself with.
  titleId: string;
  values: CaptureValues;
  errors: CaptureErrors;
  status: CaptureStatus;
  onChange: (changes: Partial<CaptureValues>) => void;
  onSubmit: () => void;
  onCancel: () => void;
  onViewExisting: () => void;
}

// The form of the manual capture: URL, platform and note, the notice when core stops it, and
// the buttons. While it sends, the fields, "Cancelar" and the close button are disabled.
export function CaptureForm({
  layout,
  titleId,
  values,
  errors,
  status,
  onChange,
  onSubmit,
  onCancel,
  onViewExisting,
}: CaptureFormProps) {
  const ids = { url: useId(), platform: useId(), note: useId() };
  const sending = status === "sending";
  const failure = failureOfStatus(status);
  const { form: formLook, header, body, footer, button } = LAYOUT[layout];

  function submit(event: SubmitEvent) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form aria-labelledby={titleId} noValidate onSubmit={submit} className={formLook}>
      <header className={`flex items-start justify-between gap-3 ${header}`}>
        <div className="flex flex-col gap-1">
          <p className="font-sans text-xs font-semibold tracking-[1.4px] text-signal">
            CAPTURA MANUAL
          </p>
          <h2 id={titleId} className="font-sans text-lg font-semibold text-text">
            Capturar link
          </h2>
        </div>
        <button
          type="button"
          aria-label="Cerrar"
          disabled={sending}
          onClick={onCancel}
          className="flex size-8 shrink-0 items-center justify-center text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-signal disabled:opacity-60"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <div className={body}>
        <Field
          id={ids.url}
          label="URL del contenido"
          hint="Pega un link https de Instagram, TikTok, LinkedIn, X o Creative Center"
          error={errors.url}
        >
          <input
            id={ids.url}
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            autoFocus
            value={values.url}
            disabled={sending}
            placeholder="https://…"
            aria-invalid={errors.url !== undefined}
            aria-describedby={`${ids.url}-hint`}
            onChange={(event) => {
              onChange({ url: event.target.value });
            }}
            className={`${fieldLook(errors.url !== undefined)} ${FIELD_HEIGHT[layout]} px-3`}
          />
        </Field>
        <Field id={ids.platform} label="Plataforma" hint="Obligatoria" error={errors.platform}>
          <PlatformSelect
            id={ids.platform}
            layout={layout}
            value={values.platform}
            disabled={sending}
            invalid={errors.platform !== undefined}
            onChange={(platform) => {
              onChange({ platform });
            }}
          />
        </Field>
        <NoteField
          id={ids.note}
          layout={layout}
          value={values.note}
          disabled={sending}
          onChange={(note) => {
            onChange({ note });
          }}
        />
        {failure !== null && <CaptureAlert kind={failure} onViewExisting={onViewExisting} />}
      </div>
      {layout === "sheet" && (
        <div aria-hidden="true" data-part="divider" className="h-px bg-border" />
      )}
      <div className={footer}>
        <button
          type="button"
          disabled={sending}
          onClick={onCancel}
          className={`${GHOST} ${button}`}
        >
          Cancelar
        </button>
        <button type="submit" disabled={sending} className={`${PRIMARY} ${button}`}>
          <PrimaryLabel status={status} />
        </button>
      </div>
    </form>
  );
}
