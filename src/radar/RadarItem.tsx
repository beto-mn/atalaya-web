import type { ReactNode } from "react";

import { Decision, ManualPill, Metrics, OwnerNote, type RadarItemActions } from "./itemParts";
import { frameLook } from "./frameLook";
import { itemMeta, sourceLine } from "./format";
import { OutlierBox } from "./OutlierBox";
import { PlatformMark } from "./PlatformMark";
import type { RadarItemData } from "./types";

export type { RadarItemActions } from "./itemParts";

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

// The desktop row of the radar: flat, with no WebGL, so a long list stays cheap. Each part
// shows what the item has: a manual capture arrives with only its link, platform and note.
export function RadarItem({ item, now, actions, highlighted = false, priority }: RadarItemProps) {
  const { id, platform, account, title, excerpt, note, origin, state } = item;
  return (
    <article
      data-state={state}
      className={`flex items-center gap-5 rounded-[20px] bg-surface px-4 py-3.5 ${frameLook(state, highlighted)}`}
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
      <Metrics item={item} className="flex gap-4" />
      {priority?.ring}
      <OutlierBox ratio={item.outlier_ratio} />
      <div aria-hidden="true" className="h-16 w-px bg-border" />
      <Decision item={item} actions={actions} className="w-49" />
    </article>
  );
}
