import { EvilRadialChart } from "@/components/evilcharts/charts/recharts-radial-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

import { NO_VALUE } from "./format";
import type { PriorityStatus } from "./types";

interface ScoreRingProps {
  status: PriorityStatus;
  // Core's score, 0 to 100 with one decimal; `null` while the item has no judgment yet.
  score: number | null;
}

const STATUS_TEXT: Record<PriorityStatus, string> = {
  ok: "prioridad",
  no_performance_data: "sin datos de desempeño",
  pending_judgment: "pendiente de juicio",
};

// A full turn is 100 points, so the arc is the score as it comes, not its rounded number.
const SCORE_MAX = 100;

// The design's ring is 44 px (`size-11` below) with a 38 px diameter and a 4 px thickness. Recharts
// puts the bar in the middle of the band between the two radii, and when the bar fills the band
// it shrinks it to 90 %. A band of 6 around a bar of 4 leaves it at exactly 4: from 15 to 19.
const BAR_SIZE = 4;
const INNER_RADIUS = 14;
const OUTER_RADIUS = 20;

const CHART_CONFIG: ChartConfig = { score: { colors: { light: ["var(--action)"] } } };
// No margin, or the clip of the chart would cut the ring. No accessibility layer, or each ring
// would be a tab stop of the list. The track is `--border`; the angle axis (its ticks) and the
// bar's shadow are not part of the design.
const CHART_PROPS = {
  accessibilityLayer: false,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
};
const CHART_CLASS =
  "aspect-auto size-11 flex-none [&_.recharts-polar-angle-axis]:hidden [&_.recharts-radial-bar-background-sector]:fill-border [&_.recharts-area]:filter-none";

function accessibleName(status: PriorityStatus, rounded: number | null): string {
  if (rounded === null) {
    return `Prioridad ${STATUS_TEXT.pending_judgment}`;
  }
  return status === "ok"
    ? `Prioridad ${String(rounded)}`
    : `Prioridad ${String(rounded)}, ${STATUS_TEXT[status]}`;
}

// The score of an item as a ring: the number inside, what it means under it. An item with no
// judgment has no score: its ring is the empty track with "—". The number is the rounded score
// and the arc the exact one.
export function ScoreRing({ status, score }: ScoreRingProps) {
  const value = status === "pending_judgment" ? null : score;
  const shownStatus = value === null ? "pending_judgment" : status;
  const rounded = value === null ? null : Math.round(value);
  const pending = rounded === null;
  return (
    <div
      role="img"
      aria-label={accessibleName(shownStatus, rounded)}
      data-status={shownStatus}
      className={`flex w-21 flex-none flex-col items-center gap-0.5 rounded-xl border bg-surface-2 px-2 py-1.5 ${
        pending ? "border-border" : "border-action"
      }`}
    >
      <div className="relative size-11">
        <EvilRadialChart
          config={CHART_CONFIG}
          data={[{ name: "score", value: value ?? 0 }]}
          nameKey="name"
          max={SCORE_MAX}
          innerRadius={INNER_RADIUS}
          outerRadius={OUTER_RADIUS}
          chartProps={CHART_PROPS}
          className={CHART_CLASS}
        >
          <EvilRadialChart.RadialBar
            dataKey="value"
            barSize={BAR_SIZE}
            cornerRadius={0}
            radialBarProps={{ isAnimationActive: false }}
          />
        </EvilRadialChart>
        <span
          className={`absolute inset-0 flex items-center justify-center font-mono text-base font-semibold ${
            pending ? "text-text-subtle" : "text-text"
          }`}
        >
          {pending ? NO_VALUE : rounded}
        </span>
      </div>
      <span className="text-center font-sans text-xs text-text-subtle">
        {STATUS_TEXT[shownStatus]}
      </span>
    </div>
  );
}
