import { EvilRadialChart } from "@/components/evilcharts/charts/recharts-radial-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

import { NO_VALUE } from "./format";
import type { PriorityStatus } from "./types";

interface ScoreRingProps {
  status: PriorityStatus;
  // Core's score, 0 to 100 with one decimal; `null` while the item has no judgment yet.
  score: number | null;
  // `regular`: the ring of the desktop row, with its word under it. `compact`: a pill with the
  // ring at the left and the word at its right, for the narrow screens.
  variant?: "regular" | "compact";
}

const STATUS_TEXT: Record<PriorityStatus, string> = {
  ok: "prioridad",
  no_performance_data: "sin datos de desempeño",
  pending_judgment: "pendiente de juicio",
};

// A full turn is 100 points, so the arc is the score as it comes, not its rounded number.
const SCORE_MAX = 100;

// Recharts puts the bar in the middle of the band between the two radii, and when the bar fills
// the band it shrinks it to 90 %. So each band is wider than its bar: the regular ring (the
// design's 44 px box, 38 px diameter and 4 px thickness) has a band of 6 around a bar of 4, from
// 15 to 19, and the compact one (28 px box, 23 px diameter and 3 px thickness) a band of 5
// around a bar of 3, from 8.5 to 11.5.
const LOOKS = {
  regular: {
    root: "flex w-21 flex-none flex-col items-center gap-0.5 rounded-xl border bg-surface-2 px-2 py-1.5",
    box: "size-11",
    innerRadius: 14,
    outerRadius: 20,
    barSize: 4,
    number: "text-base",
    text: "text-center",
  },
  compact: {
    root: "flex flex-none items-center gap-1.5 rounded-full border bg-surface-2 py-[3px] pr-2.5 pl-[3px]",
    box: "size-7",
    innerRadius: 7.5,
    outerRadius: 12.5,
    barSize: 3,
    number: "text-xs",
    text: "whitespace-nowrap",
  },
} as const;

const CHART_CONFIG: ChartConfig = { score: { colors: { light: ["var(--action)"] } } };
// No margin, or the clip of the chart would cut the ring. No accessibility layer, or each ring
// would be a tab stop of the list. The track is `--border`; the angle axis (its ticks) and the
// bar's shadow are not part of the design.
const CHART_PROPS = {
  accessibilityLayer: false,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
};
const CHART_CLASS =
  "aspect-auto flex-none [&_.recharts-polar-angle-axis]:hidden [&_.recharts-radial-bar-background-sector]:fill-border [&_.recharts-area]:filter-none";

function accessibleName(status: PriorityStatus, rounded: number | null): string {
  if (rounded === null) {
    return `Prioridad ${STATUS_TEXT.pending_judgment}`;
  }
  return status === "ok"
    ? `Prioridad ${String(rounded)}`
    : `Prioridad ${String(rounded)}, ${STATUS_TEXT[status]}`;
}

// The score of an item as a ring: the number inside, what it means next to it. An item with no
// judgment has no score: its ring is the empty track with "—". The number is the rounded score
// and the arc the exact one.
export function ScoreRing({ status, score, variant = "regular" }: ScoreRingProps) {
  const value = status === "pending_judgment" ? null : score;
  const shownStatus = value === null ? "pending_judgment" : status;
  const rounded = value === null ? null : Math.round(value);
  const pending = rounded === null;
  const look = LOOKS[variant];
  return (
    <div
      role="img"
      aria-label={accessibleName(shownStatus, rounded)}
      data-status={shownStatus}
      className={`${look.root} ${pending ? "border-border" : "border-action"}`}
    >
      <div className={`relative ${look.box}`}>
        <EvilRadialChart
          config={CHART_CONFIG}
          data={[{ name: "score", value: value ?? 0 }]}
          nameKey="name"
          max={SCORE_MAX}
          innerRadius={look.innerRadius}
          outerRadius={look.outerRadius}
          chartProps={CHART_PROPS}
          className={`${CHART_CLASS} ${look.box}`}
        >
          <EvilRadialChart.RadialBar
            dataKey="value"
            barSize={look.barSize}
            cornerRadius={0}
            radialBarProps={{ isAnimationActive: false }}
          />
        </EvilRadialChart>
        <span
          className={`absolute inset-0 flex items-center justify-center font-mono font-semibold ${look.number} ${
            pending ? "text-text-subtle" : "text-text"
          }`}
        >
          {pending ? NO_VALUE : rounded}
        </span>
      </div>
      <span className={`font-sans text-xs text-text-subtle ${look.text}`}>
        {STATUS_TEXT[shownStatus]}
      </span>
    </div>
  );
}
