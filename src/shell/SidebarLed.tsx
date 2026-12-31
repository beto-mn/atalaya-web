import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState } from "react";

import {
  CLOSED_SHAPE,
  ITEM_HEIGHT,
  LED_STROKE,
  OPEN_SHAPE,
  entryPath,
  ledBox,
  ledPath,
  tabBox,
  tabPath,
  travelSpan,
  type SidebarShape,
} from "./ledGeometry";
import {
  MODULES,
  VERSION_LABEL,
  type Module,
  type ModuleId,
  type NavigableModuleId,
} from "./modules";
import { EASE, LAST_PHASE, STEP_MS, useLedMotion, type Motion } from "./useLedMotion";

interface SidebarLedProps {
  activeId: ModuleId;
  onNavigate: (id: NavigableModuleId) => void;
  defaultOpen?: boolean;
  // Cuts straight to the new item. By default it follows the browser's setting.
  reducedMotion?: boolean;
}

function Led({
  shape,
  index,
  opacity = 1,
  entry,
}: {
  shape: SidebarShape;
  index: number;
  opacity?: number;
  entry?: "above" | "below";
}) {
  const gradient = useId();
  const box = ledBox(shape, index);
  return (
    <svg
      aria-hidden="true"
      data-part={entry ? "entry" : "led"}
      data-index={index}
      className="pointer-events-none absolute z-2 overflow-visible"
      style={{
        ...box,
        opacity,
        transition: `opacity ${String(STEP_MS)}ms ${EASE}`,
        filter: "drop-shadow(0 0 3px var(--signal)) drop-shadow(0 0 11px var(--signal-glow))",
      }}
      viewBox={["0 0", box.width, box.height].join(" ")}
    >
      <defs>
        <linearGradient
          id={gradient}
          gradientUnits="userSpaceOnUse"
          x1="0"
          x2={box.width}
          y1="0"
          y2="0"
        >
          <stop offset="0" style={{ stopColor: "var(--signal)" }} />
          <stop offset="0.7" style={{ stopColor: "var(--signal)" }} />
          <stop offset="1" style={{ stopColor: "var(--signal-glow)" }} />
        </linearGradient>
      </defs>
      <path
        d={entry ? entryPath(shape, entry) : ledPath(shape)}
        fill="none"
        stroke={entry ? "var(--signal)" : `url(#${gradient})`}
        strokeWidth={LED_STROKE}
      />
    </svg>
  );
}

function ActiveTab({
  shape,
  index,
  opacity,
}: {
  shape: SidebarShape;
  index: number;
  opacity: number;
}) {
  const box = tabBox(shape, index);
  return (
    <svg
      aria-hidden="true"
      data-part="tab"
      data-index={index}
      className="pointer-events-none absolute z-1 overflow-visible"
      style={{ ...box, opacity, transition: `opacity ${String(STEP_MS)}ms ${EASE}` }}
      viewBox={["0 0", box.width, box.height].join(" ")}
    >
      <path d={tabPath(shape)} fill="var(--bg)" />
    </svg>
  );
}

// What the animation draws in each phase. Between changes only the active tab and its LED.
function Indicator({ shape, motion }: { shape: SidebarShape; motion: Motion }) {
  const { settled, from, phase } = motion;
  if (phase === LAST_PHASE) {
    return (
      <>
        <ActiveTab shape={shape} index={settled} opacity={1} />
        <Led shape={shape} index={settled} />
      </>
    );
  }
  if (phase < 2) {
    const span = travelSpan(from, settled);
    return (
      <>
        <ActiveTab shape={shape} index={from} opacity={1} />
        <Led shape={shape} index={from} opacity={phase === 0 ? 1 : 0.5} />
        {phase === 1 && (
          <div
            aria-hidden="true"
            data-part="travel"
            className="pointer-events-none absolute right-4 z-2 w-[1.4px] translate-x-1/2"
            style={{
              ...span,
              background:
                "linear-gradient(to bottom, var(--signal-transparent), var(--signal) 30% 70%, var(--signal-transparent))",
              boxShadow: "0 0 3px var(--signal), 0 0 11px var(--signal-glow)",
            }}
          />
        )}
      </>
    );
  }
  return (
    <>
      <ActiveTab shape={shape} index={settled} opacity={0.6} />
      <Led shape={shape} index={settled} opacity={0.5} />
      <Led shape={shape} index={settled} entry={from < settled ? "above" : "below"} />
    </>
  );
}

const ROW =
  "flex h-11 items-center gap-[13px] rounded-[22px] px-[13px] font-sans text-md outline-none focus-visible:ring-2 focus-visible:ring-signal";

function NavRow({
  module,
  open,
  active,
  current,
  onNavigate,
}: {
  module: Module;
  open: boolean;
  // `active` is the look (it lags during the animation); `current` is the page.
  active: boolean;
  current: boolean;
  onNavigate: (id: NavigableModuleId) => void;
}) {
  const { icon: Icon, label, soon } = module;
  const width = open ? "w-full" : "w-11";
  const tone = soon ? "text-text-subtle" : "text-text-muted";
  const look = active ? "font-semibold text-text" : `bg-surface-hover font-normal ${tone}`;
  const content = (
    <>
      <Icon size={18} aria-hidden="true" className={active ? "text-nav-active-icon" : tone} />
      <span className={open ? "" : "sr-only"}>{label}</span>
      {soon && open && <span className="ml-auto font-mono text-xs text-text-subtle">Pronto</span>}
    </>
  );

  if (soon) {
    return (
      <button
        type="button"
        disabled
        aria-label={`${label}, pronto`}
        className={`${ROW} ${width} ${look}`}
      >
        {content}
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-current={current ? "page" : undefined}
      onClick={() => {
        onNavigate(module.id as NavigableModuleId);
      }}
      className={`${ROW} ${width} ${look}`}
    >
      {content}
    </button>
  );
}

export function SidebarLed({
  activeId,
  onNavigate,
  defaultOpen = true,
  reducedMotion,
}: SidebarLedProps) {
  const [open, setOpen] = useState(defaultOpen);
  const active = MODULES.findIndex((module) => module.id === activeId);
  const motion = useLedMotion(active, reducedMotion);
  const shape = open ? OPEN_SHAPE : CLOSED_SHAPE;
  const visuallyActive = motion.phase < 2 ? motion.from : motion.settled;
  const toggleLabel = open ? "Cerrar barra lateral" : "Abrir barra lateral";
  const ToggleIcon = open ? ChevronLeft : ChevronRight;
  const toggle = (
    <button
      type="button"
      aria-expanded={open}
      aria-label={toggleLabel}
      onClick={() => {
        setOpen(!open);
      }}
      className="flex size-7 items-center justify-center rounded-[14px] border border-border bg-surface-hover outline-none focus-visible:ring-2 focus-visible:ring-signal"
    >
      <ToggleIcon size={16} aria-hidden="true" className="text-text-muted" />
    </button>
  );

  return (
    <aside
      aria-label="Barra lateral"
      data-open={open}
      data-phase={motion.phase === LAST_PHASE ? "settled" : motion.phase}
      className={`relative flex h-full p-4 ${open ? "w-66" : "w-26"}`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-4 z-0 rounded-[28px] border border-border bg-surface shadow-glass"
      />
      <Indicator shape={shape} motion={motion} />
      <div className={`relative z-10 flex flex-1 flex-col gap-7 py-6 ${open ? "px-3" : "px-3.5"}`}>
        <div className={`flex h-7 items-center ${open ? "gap-2.5 pl-3" : "justify-center"}`}>
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-full bg-signal shadow-[0_0_8px_var(--signal-glow)]"
          />
          {open && (
            <>
              <span className="font-display text-md tracking-[2px] text-text">ATALAYA</span>
              <span className="flex-1" />
              {toggle}
            </>
          )}
        </div>
        <nav aria-label="Módulos">
          <ul className="flex flex-col gap-2">
            {MODULES.map((module, index) => (
              <li key={module.id} style={{ height: ITEM_HEIGHT }}>
                <NavRow
                  module={module}
                  open={open}
                  active={index === visuallyActive}
                  current={index === active}
                  onNavigate={onNavigate}
                />
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex-1" />
        {open ? (
          <span className="font-mono text-xs text-text-subtle">{VERSION_LABEL}</span>
        ) : (
          <div className="flex justify-center">{toggle}</div>
        )}
      </div>
    </aside>
  );
}
