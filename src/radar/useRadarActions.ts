import { useState } from "react";

import type { RadarItem, RadarItemChanges } from "../api/radar";
import { stateName } from "./format";
import type { ToastData } from "./Toast";
import { useUpdateRadarItem } from "./useUpdateRadarItem";

// The editor that is open: the note of an item being saved as an idea, or the note of an item
// that already has a decision.
export interface Editing {
  id: string;
  mode: "idea" | "note";
}

// One save, with the texts of its toasts. It can be asked again, so "Reintentar" repeats it.
interface Attempt {
  id: string;
  changes: RadarItemChanges;
  // The toast after core accepts it, if any.
  succeeded: ToastData | null;
  failed: string;
}

// The decisions on the items of the list: save as an idea (with an optional note), discard,
// undo and edit the note. Each one is an optimistic update (`useUpdateRadarItem`); the toast
// says how it went and offers what can be done next.
export function useRadarActions(items: readonly RadarItem[]) {
  const update = useUpdateRadarItem();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);

  function save(attempt: Attempt) {
    update.mutateAsync({ id: attempt.id, changes: attempt.changes }).then(
      () => {
        setToast(attempt.succeeded);
      },
      () => {
        setToast({
          tone: "error",
          message: attempt.failed,
          action: {
            label: "Reintentar",
            onClick: () => {
              save(attempt);
            },
          },
        });
      },
    );
  }

  // `knownPrevious` is the state the item will have when the attempt runs, for an attempt that is
  // built before then (the undo that a toast offers): the list may not show it yet.
  function stateAttempt(
    id: string,
    state: RadarItem["state"],
    note?: string,
    knownPrevious?: RadarItem["state"],
  ): Attempt | null {
    const previous = knownPrevious ?? items.find((item) => item.id === id)?.state;
    if (previous === undefined) {
      return null;
    }
    const failed = `No se pudo guardar "${stateName(state)}". El elemento volvió a ${stateName(previous)}.`;
    const changes: RadarItemChanges =
      note === undefined || note === "" ? { state } : { state, note };
    return { id, changes, succeeded: null, failed };
  }

  function undo(id: string, from?: RadarItem["state"]) {
    const attempt = stateAttempt(id, "unreviewed", undefined, from);
    if (attempt !== null) {
      setToast(null);
      save(attempt);
    }
  }

  function decide(id: string, state: "idea" | "discarded", note?: string) {
    const attempt = stateAttempt(id, state, note);
    if (attempt === null) {
      return;
    }
    setEditing(null);
    save({
      ...attempt,
      succeeded: {
        tone: "success",
        message: state === "idea" ? "Guardado como idea" : "Descartado",
        action: {
          label: "Deshacer",
          onClick: () => {
            // The item is in the state that was just saved, not in the one the list had.
            undo(id, state);
          },
        },
      },
    });
  }

  return {
    editing,
    toast,
    closeToast: () => {
      setToast(null);
    },
    openIdeaEditor: (id: string) => {
      setEditing({ id, mode: "idea" });
    },
    openNoteEditor: (id: string) => {
      setEditing({ id, mode: "note" });
    },
    closeEditor: () => {
      setEditing(null);
    },
    saveIdea: (id: string, note: string) => {
      decide(id, "idea", note);
    },
    discard: (id: string) => {
      decide(id, "discarded");
    },
    undo: (id: string) => {
      undo(id);
    },
    saveNote: (id: string, note: string) => {
      setEditing(null);
      save({
        id,
        // An empty note is sent as the empty text, which core erases.
        changes: { note },
        succeeded: { tone: "success", message: "Nota guardada" },
        failed: "No se pudo guardar la nota.",
      });
    },
  };
}
