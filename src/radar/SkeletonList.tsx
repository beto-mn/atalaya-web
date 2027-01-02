const ROWS = 6;
const CARDS = 3;

function SkeletonRow() {
  return (
    <div
      data-part="skeleton"
      className="flex h-[118px] flex-col gap-3 rounded-[20px] border border-border bg-surface p-5"
    >
      <div className="h-3 w-40 rounded-full bg-skeleton" />
      <div className="h-4 w-2/3 rounded-full bg-skeleton" />
      <div className="h-3 w-1/3 rounded-full bg-skeleton" />
    </div>
  );
}

// The placeholder of a card of the narrow screens: its source, title, meta, three metrics and
// the row of the decision.
function SkeletonCard() {
  return (
    <div
      data-part="skeleton"
      className="flex flex-col gap-3 rounded-[20px] border border-border bg-surface p-4"
    >
      <div className="h-3 w-40 max-w-full rounded-sm bg-skeleton" />
      <div className="h-[18px] rounded-full bg-skeleton" />
      <div className="h-3 w-60 max-w-full rounded-sm bg-skeleton" />
      <div className="flex gap-3">
        <div className="h-8 flex-1 rounded-lg bg-skeleton" />
        <div className="h-8 flex-1 rounded-lg bg-skeleton" />
        <div className="h-8 flex-1 rounded-lg bg-skeleton" />
      </div>
      <div className="h-9 rounded-full bg-skeleton" />
    </div>
  );
}

interface SkeletonListProps {
  // `row`: the rows of the desktop. `card`: the cards of the narrow screens.
  shape?: "row" | "card";
  rows?: number;
}

export function SkeletonList({ shape = "row", rows }: SkeletonListProps) {
  const card = shape === "card";
  const count = rows ?? (card ? CARDS : ROWS);
  return (
    <div role="status" aria-busy="true" className={`flex flex-col ${card ? "gap-3" : "gap-2"}`}>
      <span className="sr-only">Cargando…</span>
      {Array.from({ length: count }, (_unused, index) =>
        card ? <SkeletonCard key={index} /> : <SkeletonRow key={index} />,
      )}
    </div>
  );
}
