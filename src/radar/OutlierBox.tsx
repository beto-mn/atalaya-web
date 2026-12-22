import { describeOutlier } from "./format";

const BOX = "flex w-19 flex-col items-end gap-0.5 rounded-xl border px-2.5 py-1.5";
const LOOK = {
  hit: "border-signal bg-surface-2",
  normal: "border-transparent",
  none: "border-transparent",
} as const;
const VALUE = {
  hit: "text-signal",
  normal: "text-text",
  none: "text-text-subtle",
} as const;

export function OutlierBox({ ratio }: { ratio: number | null }) {
  const outlier = describeOutlier(ratio);
  return (
    <div data-outlier={outlier.kind} className={`${BOX} ${LOOK[outlier.kind]}`}>
      <span className={`font-mono text-lg font-semibold ${VALUE[outlier.kind]}`}>
        {outlier.value}
      </span>
      <span className="font-sans text-xs whitespace-nowrap text-text-subtle">
        {outlier.caption}
      </span>
    </div>
  );
}
