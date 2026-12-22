const ROWS = 6;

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

export function SkeletonList({ rows = ROWS }: { rows?: number }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-2">
      <span className="sr-only">Cargando…</span>
      {Array.from({ length: rows }, (_unused, index) => (
        <SkeletonRow key={index} />
      ))}
    </div>
  );
}
