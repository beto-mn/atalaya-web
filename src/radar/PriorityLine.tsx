import { Hourglass } from "lucide-react";

import { ScoreHelp } from "./ScoreHelp";
import { ScoreRing } from "./ScoreRing";
import type { PriorityStatus } from "./types";

interface PriorityLineBase {
  status: PriorityStatus;
  // The pillar and the reason come from the AI's judgment: `null` until it has one.
  pillar: string | null;
  reason: string | null;
}

// The `mobile` line draws the score itself, as the compact ring; the regular one leaves the ring
// to the row.
type PriorityLineProps =
  | (PriorityLineBase & { variant?: "regular" })
  | (PriorityLineBase & { variant: "mobile"; score: number | null });

const PENDING_TEXT = "El pilar y el motivo llegan cuando la IA lo revise.";

// The line of the narrow screens: the ring, the pillar and the help in one row, and under it the
// reason, in as many lines as it needs.
function MobilePriorityLine({
  status,
  pillar,
  reason,
  score,
}: PriorityLineBase & { score: number | null }) {
  const pending = status === "pending_judgment";
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <ScoreRing status={status} score={score} variant="compact" />
        {!pending && pillar !== null && (
          <span className="min-w-0 truncate rounded-full bg-action-soft px-2 py-[3px] font-sans text-xs font-medium text-text">
            ✦ {pillar}
          </span>
        )}
        <span className="flex-1" />
        <ScoreHelp />
      </div>
      {pending ? (
        <p className="flex items-start gap-2 font-sans text-sm text-text-subtle">
          <Hourglass size={13} aria-hidden="true" className="mt-0.5 flex-none" />
          {PENDING_TEXT}
        </p>
      ) : (
        reason !== null && <p className="font-sans text-sm text-text">{reason}</p>
      )}
    </div>
  );
}

// The line under an item's meta: its pillar, why it ranks where it does, and the help on the
// score. An item that has no judgment yet says so; a judged one leaves out the part that is `null`.
export function PriorityLine(props: PriorityLineProps) {
  if (props.variant === "mobile") {
    return <MobilePriorityLine {...props} />;
  }
  const { status, pillar, reason } = props;
  return (
    <div className="flex min-w-0 items-center gap-2">
      {status === "pending_judgment" ? (
        <>
          <Hourglass size={13} aria-hidden="true" className="flex-none text-text-subtle" />
          <span className="min-w-0 truncate font-sans text-sm text-text-subtle">
            {PENDING_TEXT}
          </span>
        </>
      ) : (
        <>
          {pillar !== null && (
            <span className="flex-none rounded-full bg-action-soft px-2 py-[3px] font-sans text-xs font-medium whitespace-nowrap text-text">
              ✦ {pillar}
            </span>
          )}
          {reason !== null && (
            <span className="min-w-0 truncate font-sans text-sm text-text">{reason}</span>
          )}
        </>
      )}
      <ScoreHelp />
    </div>
  );
}
