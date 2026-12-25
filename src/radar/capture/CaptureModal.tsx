import { useId, useRef, useState, type ReactNode } from "react";

import { DuplicateItemError } from "../../api/errors";
import { BottomSheet } from "../../shell/BottomSheet";
import { useModalBehavior } from "../../shell/useModalBehavior";
import { useNarrowViewport } from "../../shell/useNarrowViewport";
import { useCaptureRadarItem } from "../useCaptureRadarItem";
import { CaptureDialog } from "./CaptureDialog";
import { CaptureForm } from "./CaptureForm";
import { failureOfError, type CaptureStatus } from "./captureStatus";
import { validateCapture, type CaptureErrors, type CaptureValues } from "./validation";

interface CaptureModalProps {
  // Closes the form with nothing captured.
  onClose: () => void;
  // The link was captured: core answered 201.
  onCaptured: () => void;
  // "Ver elemento": the link is a duplicate of the item with this id.
  onViewExisting: (id: string) => void;
}

const EMPTY: CaptureValues = { url: "", platform: undefined, note: "" };

// The scrim the dialog is centered on. The sheet brings its own (`BottomSheet`).
function DialogScrim({ onClose, children }: { onClose: (() => void) | null; children: ReactNode }) {
  const scrim = useRef<HTMLDivElement>(null);
  useModalBehavior(scrim, onClose);
  return (
    <div ref={scrim} className="fixed inset-0 z-50 flex items-center justify-center bg-scrim">
      {children}
    </div>
  );
}

// The manual capture: the form in a dialog from 768 px up and in a bottom sheet below it, with the
// state of the capture (fields, the client's validation and core's answer) between them.
export function CaptureModal({ onClose, onCaptured, onViewExisting }: CaptureModalProps) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<CaptureErrors>({});
  const capture = useCaptureRadarItem();
  const narrow = useNarrowViewport();
  const titleId = useId();

  let status: CaptureStatus = "idle";
  if (capture.isPending) {
    status = "sending";
  } else if (capture.error !== null) {
    status = failureOfError(capture.error);
  } else if (errors.url !== undefined || errors.platform !== undefined) {
    status = "validation";
  }
  // Nothing closes it while it sends: the answer would have nowhere to go.
  const close = status === "sending" ? null : onClose;

  function change(changes: Partial<CaptureValues>) {
    setValues({ ...values, ...changes });
    // A field that was wrong stops being marked as soon as it is edited.
    setErrors({
      ...errors,
      ...("url" in changes && { url: undefined }),
      ...("platform" in changes && { platform: undefined }),
    });
  }

  function submit() {
    const result = validateCapture(values);
    if (!result.valid) {
      capture.reset();
      setErrors(result.errors);
      return;
    }
    capture.mutate(result.capture, {
      onSuccess: () => {
        onCaptured();
      },
    });
  }

  const form = (layout: "dialog" | "sheet") => (
    <CaptureForm
      layout={layout}
      titleId={titleId}
      values={values}
      errors={errors}
      status={status}
      onChange={change}
      onSubmit={submit}
      onCancel={onClose}
      onViewExisting={() => {
        if (capture.error instanceof DuplicateItemError) {
          onViewExisting(capture.error.existingId);
        }
      }}
    />
  );

  if (narrow) {
    return (
      <BottomSheet labelledBy={titleId} onClose={close}>
        {form("sheet")}
      </BottomSheet>
    );
  }
  return (
    <DialogScrim onClose={close}>
      <CaptureDialog status={status} titleId={titleId}>
        {form("dialog")}
      </CaptureDialog>
    </DialogScrim>
  );
}
