import { ExternalLink, Hand, Lightbulb, Pencil, StickyNote, Undo2, X } from "lucide-react";
import type { ReactNode } from "react";

import { NO_VALUE, formatCount, itemMeta, sourceLine, stateName } from "./format";
import { OutlierBox } from "./OutlierBox";
import { PlatformMark } from "./PlatformMark";
import type { ItemState, RadarItemData } from "./types";

export interface RadarItemActions {
  onSaveIdea: (id: string) => void;
  onDiscard: (id: string) => void;
  onUndo: (id: string) => void;
  onEditNote: (id: string) => void;
}

// The priority of an item, drawn by the caller: the ring goes between the metrics and the outlier
// box, and the line under the meta. Only the sections that rank their items pass it.
export interface RadarItemPriority {
  ring: ReactNode;
  line: ReactNode;
}

interface RadarItemProps {
  item: RadarItemData;
  // The clock, so the row says "hoy 07:02" or a date without reading the time itself.
  now: Date;
  actions: RadarItemActions;
  // Draws the outline of the item a duplicate capture pointed to (its tag is drawn above the row).
  highlighted?: boolean;
  priority?: RadarItemPriority;
}

const ROW_LOOK: Record<ItemState, string> = {
  unreviewed: "border-border",
  idea: "border-action",
  discarded: "border-border opacity-60",
};

// The outline of 1.5 px in `signal` (the width is set on the row) with its two glows, the outer
// one and the inner one. It takes the place of the border of the state, so the two never compete.
const HIGHLIGHT_LOOK =
  "border-signal shadow-[0_0_14px_var(--signal-glow),inset_0_0_8px_var(--signal)]";

const DOT_LOOK: Record<ItemState, string> = {
  unreviewed: "bg-text-subtle",
  idea: "bg-action shadow-[0_0_8px_var(--action)]",
  discarded: "bg-text-subtle",
};

const ICON_BUTTON =
  "flex size-[30px] items-center justify-center rounded-full border border-border text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-signal";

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

// A link from core is shown as a link only when it is a web link.
function isWebUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex w-16 flex-col items-end gap-0.5">
      <span className="font-mono text-base text-text">{value}</span>
      <span className="font-sans text-xs text-text-subtle">{label}</span>
    </div>
  );
}

function Metrics({ item }: { item: RadarItemData }) {
  // A trend has no views, likes or comments: it has the volume of searches.
  if (item.format === "trend") {
    return <Metric value={item.approx_traffic ?? NO_VALUE} label="búsquedas" />;
  }
  const { views, likes, comments } = item.metrics;
  return (
    <div className="flex gap-4">
      <Metric value={formatCount(views)} label="Vistas" />
      <Metric value={formatCount(likes)} label="Likes" />
      <Metric value={formatCount(comments)} label="Coment." />
    </div>
  );
}

function ManualPill() {
  return (
    <span className="flex items-center gap-1 rounded-full border border-action px-1.5 py-0.5 font-sans text-xs font-medium text-text">
      <Hand size={11} aria-hidden="true" className="text-nav-active-icon" />
      Manual
    </span>
  );
}

function Decision({ item, actions }: { item: RadarItemData; actions: RadarItemActions }) {
  const { id, state, url } = item;
  return (
    <div className="flex w-49 flex-col gap-2">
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

function OwnerNote({ note, onEdit }: { note: string; onEdit: () => void }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-action-soft px-2.5 py-1.5">
      <StickyNote size={13} aria-hidden="true" className="text-nav-active-icon" />
      <span className="flex-1 font-sans text-sm text-text">Tu nota: {note}</span>
      <button
        type="button"
        aria-label="Editar nota"
        title="Editar nota"
        onClick={onEdit}
        className="text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-signal"
      >
        <Pencil size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

// The desktop row of the radar: flat, with no WebGL, so a long list stays cheap. Each part
// shows what the item has: a manual capture arrives with only its link, platform and note.
export function RadarItem({ item, now, actions, highlighted = false, priority }: RadarItemProps) {
  const { id, platform, account, title, excerpt, note, origin, state } = item;
  return (
    <article
      data-state={state}
      className={`flex items-center gap-5 rounded-[20px] bg-surface px-4 py-3.5 ${
        highlighted
          ? `border-[1.5px] ${HIGHLIGHT_LOOK} ${state === "discarded" ? "opacity-60" : ""}`
          : `border ${ROW_LOOK[state]}`
      }`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <PlatformMark platform={platform} />
          {account !== null && (
            <span className="font-sans text-sm font-medium text-text">{account}</span>
          )}
          <span className="font-sans text-xs text-text-subtle">
            {sourceLine(platform, item.market)}
          </span>
          {origin === "manual" && <ManualPill />}
        </div>
        <h3
          className={`text-md font-semibold break-words text-text ${title === null ? "font-mono" : "font-sans"}`}
        >
          {title ?? item.url}
        </h3>
        {excerpt !== null && <p className="font-sans text-sm text-text-muted">{excerpt}</p>}
        <p className="font-mono text-xs text-text-subtle">{itemMeta(item, now)}</p>
        {priority?.line}
        {note !== null && (
          <OwnerNote
            note={note}
            onEdit={() => {
              actions.onEditNote(id);
            }}
          />
        )}
      </div>
      <Metrics item={item} />
      {priority?.ring}
      <OutlierBox ratio={item.outlier_ratio} />
      <div aria-hidden="true" className="h-16 w-px bg-border" />
      <Decision item={item} actions={actions} />
    </article>
  );
}
