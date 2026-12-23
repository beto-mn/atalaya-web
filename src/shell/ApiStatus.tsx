import { useHealth } from "../health/useHealth";

type ApiState = "checking" | "ok" | "no-db" | "offline";

interface Look {
  label: string;
  // The dot and its glow take the color of the tone (the design's Badge: success, warning,
  // danger and neutral).
  dot: string;
}

const LOOKS: Record<ApiState, Look> = {
  checking: { label: "API · comprobando", dot: "bg-text-subtle" },
  ok: { label: "API · ok", dot: "bg-success shadow-[0_0_8px_var(--success)]" },
  "no-db": { label: "API · sin base de datos", dot: "bg-warning shadow-[0_0_8px_var(--warning)]" },
  offline: { label: "API · sin conexión", dot: "bg-danger shadow-[0_0_8px_var(--danger)]" },
};

// "Comprobando" lasts until the first answer: the checks that follow keep the last state on
// screen until their own answer comes, so the badge does not flicker every 30 s. Any failure (the
// network, an HTTP error, a body that is not core's, or no answer in 5 s) is "sin conexión".
function useApiState(): ApiState {
  const { data, isError, isPending } = useHealth();
  if (isError) {
    return "offline";
  }
  if (isPending) {
    return "checking";
  }
  return data.database === "ok" ? "ok" : "no-db";
}

export function ApiStatus() {
  const state = useApiState();
  const { label, dot } = LOOKS[state];
  return (
    <div
      role="status"
      aria-label="Estado de la API"
      data-state={state}
      className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-surface-hover px-2 py-[3px] font-sans text-xs font-medium text-text-muted"
    >
      <span aria-hidden="true" className={`relative size-1.5 shrink-0 rounded-full ${dot}`}>
        {state === "offline" && (
          <span
            data-part="ring"
            className="absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-danger opacity-45 shadow-[0_0_6px_var(--danger)]"
          />
        )}
      </span>
      {label}
    </div>
  );
}
