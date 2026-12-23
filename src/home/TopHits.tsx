import { ChevronRight } from "lucide-react";

import type { RadarItem } from "../api/radar";
import { describeOutlier, formatDaysAgo, platformName, stateName } from "../radar/format";
import { PlatformMark } from "../radar/PlatformMark";
import type { ItemState } from "../radar/types";
import { isWebUrl } from "../radar/webUrl";

// A flat row. Up to 1024 it has the mark, the title with the platform under it, and the right
// block (date, ratio, state) under both on a phone. From 1024 it is one line of fixed cells.
const ROW =
  "grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 border-b border-border py-3 lg:grid-cols-[230px_1fr_auto_auto_96px_16px]";

// The dot of the state: a lit one for what needs a decision or is an idea, a quiet one for the rest.
const DOT: Record<ItemState, string> = {
  unreviewed: "bg-signal shadow-[0_0_8px_var(--signal)]",
  idea: "bg-action shadow-[0_0_8px_var(--action)]",
  discarded: "bg-text-subtle",
};

function StateBadge({ state }: { state: ItemState }) {
  return (
    <span className="flex items-center gap-1.5 rounded-sm border border-border bg-surface-hover px-2 py-[3px] font-sans text-xs font-medium text-text-muted">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${DOT[state]}`} />
      {stateName(state)}
    </span>
  );
}

// "YouTube · Example Channel", or just the platform when the item has no account.
function platformLine(item: RadarItem): string {
  return [platformName(item.platform), item.account].filter((part) => part !== null).join(" · ");
}

function RowContent({ item, now, link }: { item: RadarItem; now: Date; link: boolean }) {
  const { title, url, state } = item;
  return (
    <>
      <span className="contents lg:flex lg:items-center lg:gap-2.5">
        <span className="max-lg:row-span-2">
          <PlatformMark platform={item.platform} />
        </span>
        <span className="font-sans text-sm text-text-muted max-lg:col-start-2 max-lg:row-start-2 lg:min-w-0 lg:truncate">
          {platformLine(item)}
        </span>
      </span>
      <span
        className={`min-w-0 text-md font-normal break-words text-text max-lg:col-start-2 max-lg:row-start-1 ${title === null ? "font-mono" : "font-sans"}`}
      >
        {title ?? url}
      </span>
      <span className="col-span-3 row-start-3 flex items-center gap-4 sm:col-span-1 sm:col-start-3 sm:row-span-2 sm:row-start-1 lg:contents">
        <span className="font-sans text-sm whitespace-nowrap text-text-subtle">
          {formatDaysAgo(item.published_at ?? item.captured_at, now)}
        </span>
        <span className="font-mono text-md font-medium text-signal">
          {describeOutlier(item.outlier_ratio).value}
        </span>
        <span className="flex lg:justify-end">
          <StateBadge state={state} />
        </span>
        {link && <ChevronRight size={16} aria-hidden="true" className="text-text-subtle" />}
      </span>
    </>
  );
}

function Row({ item, now }: { item: RadarItem; now: Date }) {
  if (!isWebUrl(item.url)) {
    return (
      <div className={ROW}>
        <RowContent item={item} now={now} link={false} />
      </div>
    );
  }
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`${ROW} outline-none focus-visible:ring-2 focus-visible:ring-signal`}
    >
      <RowContent item={item} now={now} link />
    </a>
  );
}

// "Lo que más pegó · 7 días": the top hits core sends, each opening its original in a new tab,
// like "Abrir" in the radar. With none, the section is not drawn.
export function TopHits({ items, now }: { items: readonly RadarItem[]; now: Date }) {
  if (items.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="top-hits-heading" className="flex flex-col">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pt-3 pb-1">
        <h3
          id="top-hits-heading"
          className="font-sans text-xs font-semibold tracking-[1.4px] text-text-subtle"
        >
          LO QUE MÁS PEGÓ · 7 DÍAS
        </h3>
        <span className="font-sans text-xs text-text-subtle">
          vistas vs el promedio de la cuenta
        </span>
      </div>
      <ul className="flex flex-col">
        {items.map((item) => (
          <li key={item.id}>
            <Row item={item} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}
