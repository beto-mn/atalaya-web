import { ExternalLink, Hand, Lightbulb, Pencil, StickyNote, Undo2, X } from "lucide-react";
import type { ReactNode } from "react";

import { NO_VALUE, formatCount, stateName } from "./format";
import type { ItemState, RadarItemData } from "./types";
import { TOUCH_AREA_GLYPH, TOUCH_AREA_ICON } from "./touchArea";
import { isWebUrl } from "./webUrl";

// What the desktop row and the mobile card have in common: the decisions on an item, its
// metrics, the manual pill, the owner's note and the look of its frame.

export interface RadarItemActions {
  onSaveIdea: (id: string) => void;
  onDiscard: (id: string) => void;
  onUndo: (id: string) => void;
  onEditNote: (id: string) => void;
}

const DOT_LOOK: Record<ItemState, string> = {
  unreviewed: "bg-text-subtle",
  idea: "bg-action shadow-[0_0_8px_var(--action)]",
  discarded: "bg-text-subtle",
};

const ICON_BUTTON = `flex size-[30px] items-center justify-center rounded-full border border-border text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-signal ${TOUCH_AREA_ICON}`;

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={ICON_BUTTON}
    >
      {children}
    </button>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex w-16 flex-col items-end gap-0.5">
      <span className="font-mono text-base text-text">{value}</span>
      <span className="font-sans text-xs text-text-subtle">{label}</span>
    </div>
  );
}

// `className` lays the columns out: side by side in the row, spread over the width in the card.
export function Metrics({ item, className }: { item: RadarItemData; className: string }) {
  // A trend has no views, likes or comments: it has the volume of searches.
  if (item.format === "trend") {
    return (
      <div className={className}>
        <Metric value={item.approx_traffic ?? NO_VALUE} label="búsquedas" />
      </div>
    );
  }
  const { views, likes, comments } = item.metrics;
  return (
    <div className={className}>
      <Metric value={formatCount(views)} label="Vistas" />
      <Metric value={formatCount(likes)} label="Likes" />
      <Metric value={formatCount(comments)} label="Coment." />
    </div>
  );
}

export function ManualPill() {
  return (
    <span className="flex items-center gap-1 rounded-full border border-action px-1.5 py-0.5 font-sans text-xs font-medium text-text">
      <Hand size={11} aria-hidden="true" className="text-nav-active-icon" />
      Manual
    </span>
  );
}

// "TU DECISIÓN" and what follows it: the state of the item and the buttons that change it.
// `className` sets the width of the block.
export function Decision({
  item,
  actions,
  className = "",
}: {
  item: RadarItemData;
  actions: RadarItemActions;
  className?: string;
}) {
  const { id, state, url } = item;
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <span className="font-sans text-xs font-semibold tracking-[1px] text-text-subtle">
        TU DECISIÓN
      </span>
      <div className="flex items-center gap-1.5">
        <span className="flex items-center gap-1.5 rounded-sm border border-border bg-surface-hover px-2 py-[3px]">
          <span aria-hidden="true" className={`size-1.5 rounded-full ${DOT_LOOK[state]}`} />
          <span className="font-sans text-xs font-medium text-text-muted">{stateName(state)}</span>
        </span>
        <span className="flex-1" />
        {isWebUrl(url) ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Abrir el original"
            title="Abrir el original"
            className={ICON_BUTTON}
          >
            <ExternalLink size={15} aria-hidden="true" />
          </a>
        ) : null}
        {state === "unreviewed" ? (
          <>
            <IconButton
              label="Guardar como idea"
              onClick={() => {
                actions.onSaveIdea(id);
              }}
            >
              <Lightbulb size={15} aria-hidden="true" />
            </IconButton>
            <IconButton
              label="Descartar"
              onClick={() => {
                actions.onDiscard(id);
              }}
            >
              <X size={15} aria-hidden="true" />
            </IconButton>
          </>
        ) : (
          <IconButton
            label="Deshacer"
            onClick={() => {
              actions.onUndo(id);
            }}
          >
            <Undo2 size={15} aria-hidden="true" />
          </IconButton>
        )}
      </div>
    </div>
  );
}

export function OwnerNote({ note, onEdit }: { note: string; onEdit: () => void }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-action-soft px-2.5 py-1.5">
      <StickyNote size={13} aria-hidden="true" className="text-nav-active-icon" />
      <span className="min-w-0 flex-1 font-sans text-sm break-words text-text">
        Tu nota: {note}
      </span>
      <button
        type="button"
        aria-label="Editar nota"
        title="Editar nota"
        onClick={onEdit}
        className={`text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-signal ${TOUCH_AREA_GLYPH}`}
      >
        <Pencil size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
