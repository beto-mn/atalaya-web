import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  children: ReactNode;
  // An error is announced; its border is `danger`.
  tone?: "neutral" | "danger";
  // The action of the state ("Reintentar", "Limpiar filtros").
  action?: { label: string; onClick: () => void };
}

const LOOK = { neutral: "border-border", danger: "border-danger" } as const;

export function EmptyState({ title, children, tone = "neutral", action }: EmptyStateProps) {
  return (
    <section
      role={tone === "danger" ? "alert" : "status"}
      className={`flex min-h-[440px] flex-col items-center justify-center gap-3 rounded-[20px] border bg-surface-2 p-10 text-center ${LOOK[tone]}`}
    >
      <h2 className="font-sans text-xl font-semibold text-text">{title}</h2>
      <div className="max-w-[480px] font-sans text-md text-text-muted">{children}</div>
      {action !== undefined && (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-2 rounded-full border border-border bg-surface-hover px-4 py-2 font-sans text-md font-medium text-text outline-none focus-visible:ring-2 focus-visible:ring-signal"
        >
          {action.label}
        </button>
      )}
    </section>
  );
}
