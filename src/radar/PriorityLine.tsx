import { Hourglass } from "lucide-react";

import { ScoreHelp } from "./ScoreHelp";
import type { PriorityStatus } from "./types";

interface PriorityLineProps {
  status: PriorityStatus;
  // The pillar and the reason come from the AI's judgment: `null` until it has one.
  pillar: string | null;
  reason: string | null;
}

const PENDING_TEXT = "El pilar y el motivo llegan cuando la IA lo revise.";

// The line under an item's meta: its pillar, why it ranks where it does, and the help on the
// score. An item that has no judgment yet says so; a judged one leaves out the part that is `null`.
export function PriorityLine({ status, pillar, reason }: PriorityLineProps) {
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
