import type { ReactNode } from "react";

import { itemMeta, sourceLine } from "./format";
import { Decision, ManualPill, Metrics, OwnerNote, type RadarItemActions } from "./itemParts";
import { frameLook } from "./frameLook";
import { OutlierBox } from "./OutlierBox";
import { PlatformMark } from "./PlatformMark";
import type { RadarItemData } from "./types";

interface RadarCardProps {
  item: RadarItemData;
  // The clock, so the card says "hoy 07:02" or a date without reading the time itself.
  now: Date;
  actions: RadarItemActions;
  // Draws the outline of the item a duplicate capture pointed to (its tag is drawn above the card).
  highlighted?: boolean;
  // The priority line of the item (`PriorityLine` in its mobile look), under the meta. Only the
  // sections that rank their items pass it.
  priority?: ReactNode;
}

// The card of the radar below 768 px (the design's Radar Card): the row of the desktop as a
// column, with the decision at the bottom. Like the row, it is flat and shows only what the item has.
export function RadarCard({ item, now, actions, highlighted = false, priority }: RadarCardProps) {
  const { id, platform, account, title, excerpt, note, origin, state } = item;
  return (
    <article
      data-state={state}
      className={`flex flex-col gap-3 rounded-[20px] bg-surface p-4 ${frameLook(state, highlighted)}`}
    >
      <div className="flex gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 self-start">
          <PlatformMark platform={platform} />
          {account !== null && (
            <span className="font-sans text-sm font-medium break-words text-text">{account}</span>
          )}
          <span className="font-sans text-xs text-text-subtle">
            {sourceLine(platform, item.market)}
          </span>
          {origin === "manual" && <ManualPill />}
        </div>
        <OutlierBox ratio={item.outlier_ratio} />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <h3
          className={`text-md font-semibold break-words text-text ${title === null ? "font-mono" : "font-sans"}`}
        >
          {title ?? item.url}
        </h3>
        {excerpt !== null && <p className="font-sans text-sm text-text-muted">{excerpt}</p>}
        <p className="font-mono text-xs text-text-subtle">{itemMeta(item, now)}</p>
        {priority}
        {note !== null && (
          <OwnerNote
            note={note}
            onEdit={() => {
              actions.onEditNote(id);
            }}
          />
        )}
      </div>
      <Metrics item={item} className="flex justify-between" />
      <div aria-hidden="true" className="h-px w-full bg-border" />
      <Decision item={item} actions={actions} />
    </article>
  );
}
