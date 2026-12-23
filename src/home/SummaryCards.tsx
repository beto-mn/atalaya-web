import type { ReactNode } from "react";

import type { RadarSummary } from "../api/radar";
import { describeOutlier, HIT_THRESHOLD } from "../radar/format";
import { PillButton } from "./PillButton";

interface SummaryCardsProps {
  summary: RadarSummary;
  onReview: () => void;
  onSeeHits: () => void;
  onSeeIdeas: () => void;
}

// The accent of a card: the color of its eyebrow and of the LED edge on top.
const ACCENT = {
  signal: {
    eyebrow: "text-signal",
    led: "bg-signal shadow-[0_0_6px_var(--signal),0_0_22px_var(--signal-glow)]",
  },
  action: {
    eyebrow: "text-action",
    led: "bg-action shadow-[0_0_6px_var(--action),0_0_22px_var(--action-glow)]",
  },
} as const;

function Card({
  label,
  accent,
  count,
  children,
}: {
  label: string;
  accent: keyof typeof ACCENT;
  count: number;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className="relative flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-linear-to-b from-surface to-surface-2 p-5 shadow-[0_14px_40px_var(--shadow),inset_0_1px_0_var(--highlight)]"
    >
      <span
        aria-hidden="true"
        className={`absolute top-0 left-5 h-px w-18 ${ACCENT[accent].led}`}
      />
      <h3 className={`font-sans text-xs font-semibold tracking-[1.4px] ${ACCENT[accent].eyebrow}`}>
        {label.toUpperCase()}
      </h3>
      <p className="font-display text-3xl text-text">{count}</p>
      <div aria-hidden="true" className="h-px w-full bg-border" />
      <div className="flex flex-1 flex-col gap-3">{children}</div>
    </section>
  );
}

function arrivedToday(count: number): string {
  return count === 1 ? "1 llegó hoy" : `${String(count)} llegaron hoy`;
}

// "≥ 3.0× su promedio · mejor 4.4×". The best is the first top hit: core sends them from the
// highest ratio down. Without a ratio there is no best to say.
function hitsLine(topHits: RadarSummary["top_hits"]): string {
  const base = `≥ ${HIT_THRESHOLD.toFixed(1)}× su promedio`;
  const best = topHits[0]?.outlier_ratio ?? null;
  return best === null ? base : `${base} · mejor ${describeOutlier(best).value}`;
}

// The three cards of Inicio. Ideas shows the lines of the latest idea only when core has one,
// and each line only when the idea has it.
export function SummaryCards({ summary, onReview, onSeeHits, onSeeIdeas }: SummaryCardsProps) {
  const { counts } = summary;
  const ideaTitle = summary.latest_idea?.title ?? null;
  const ideaNote = summary.latest_idea?.note ?? null;
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <Card label="Por revisar" accent="signal" count={counts.unreviewed}>
        <div className="flex flex-col gap-1">
          <p className="font-sans text-sm text-signal">{arrivedToday(summary.unreviewed_today)}</p>
        </div>
        <div className="mt-auto">
          <PillButton variant="secondary" onClick={onReview}>
            Revisar →
          </PillButton>
        </div>
      </Card>
      <Card label="Pegaron · 7 días" accent="signal" count={summary.hits_last_7_days}>
        <div className="flex flex-col gap-1">
          <p className="font-sans text-sm text-signal">{hitsLine(summary.top_hits)}</p>
        </div>
        <div className="mt-auto">
          <PillButton variant="flush" onClick={onSeeHits}>
            Ver los que pegaron →
          </PillButton>
        </div>
      </Card>
      <Card label="Ideas" accent="action" count={counts.idea}>
        <div className="flex flex-col gap-1">
          {ideaTitle !== null && (
            <p className="truncate font-sans text-sm font-medium text-text">{ideaTitle}</p>
          )}
          {ideaNote !== null && (
            <p className="truncate font-sans text-sm text-action">{ideaNote}</p>
          )}
        </div>
        <div className="mt-auto">
          <PillButton variant="flush" onClick={onSeeIdeas}>
            Ver ideas →
          </PillButton>
        </div>
      </Card>
    </div>
  );
}
