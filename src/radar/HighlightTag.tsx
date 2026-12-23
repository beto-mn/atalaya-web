import { LocateFixed } from "lucide-react";

// The tag above the row of the item a duplicate capture pointed to (the design's Highlight Tag).
export function HighlightTag() {
  return (
    <span className="flex h-[22px] w-fit items-center gap-1.5 rounded-full bg-ambient-signal px-2.5 font-sans text-xs font-semibold text-signal">
      <LocateFixed size={12} aria-hidden="true" />
      Ya estaba en tu radar
    </span>
  );
}
