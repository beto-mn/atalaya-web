// The way out of a modal sheet for a screen reader on a touch screen, which cannot reach the
// scrim or the tab bar while the sheet is modal. It is only seen when it has the focus.
export function SheetExitButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="sr-only focus-visible:not-sr-only focus-visible:self-start focus-visible:rounded-full focus-visible:px-3 focus-visible:py-1.5 focus-visible:font-sans focus-visible:text-sm focus-visible:text-text focus-visible:ring-2 focus-visible:ring-signal focus-visible:outline-none"
    >
      {label}
    </button>
  );
}
