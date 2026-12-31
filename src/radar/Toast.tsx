import { X } from "lucide-react";

export interface ToastData {
  tone: "success" | "error";
  message: string;
  action?: { label: string; onClick: () => void };
}

const DOT = {
  success: "bg-success shadow-[0_0_8px_var(--success)]",
  error: "bg-danger shadow-[0_0_8px_var(--danger-glow)]",
} as const;

// Glass in plain CSS: the toast is small and short-lived, so it does not use the WebGL glass.
// Sticks to the bottom of the content area, centered, while the list scrolls under it. Below 768 px
// it floats over everything, 14 px above the 104 px frame of the tab bar (and the safe area).
export function Toast({ toast, onClose }: { toast: ToastData; onClose: () => void }) {
  return (
    <div className="pointer-events-none sticky bottom-6 flex justify-center max-md:fixed max-md:inset-x-4 max-md:bottom-[calc(118px+env(safe-area-inset-bottom))] max-md:z-70">
      <div
        role={toast.tone === "error" ? "alert" : "status"}
        className="pointer-events-auto relative flex items-center max-md:w-full gap-2.5 rounded-lg border border-glass-edge bg-glass-fill px-3.5 py-2.5 shadow-[0_18px_36px_var(--glass-shadow),inset_0_1px_0_var(--highlight)] backdrop-blur-[6px]"
      >
        <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${DOT[toast.tone]}`} />
        <span className="font-sans text-sm text-text max-md:flex-1">{toast.message}</span>
        {toast.action !== undefined && (
          <button
            type="button"
            onClick={toast.action.onClick}
            className="font-sans text-sm font-medium text-signal outline-none focus-visible:ring-2 focus-visible:ring-signal"
          >
            {toast.action.label}
          </button>
        )}
        <button
          type="button"
          aria-label="Cerrar aviso"
          onClick={onClose}
          className="text-text-subtle outline-none focus-visible:ring-2 focus-visible:ring-signal"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
