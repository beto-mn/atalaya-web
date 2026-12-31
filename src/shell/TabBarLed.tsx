import { Cpu, House, LayoutGrid, Radar, Wallet, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";

import { MoreSheet } from "./MoreSheet";
import type { NavigableModuleId } from "./modules";
import {
  BAR_HEIGHT,
  BAR_WIDTH,
  LED_STROKE,
  SLOT_WIDTH,
  entryPath,
  ledPath,
  tabPath,
  travelBox,
} from "./tabBarGeometry";
import { EASE, LAST_PHASE, STEP_MS, useLedMotion, type Motion } from "./useLedMotion";

interface Tab {
  id: NavigableModuleId | "tech" | "finance" | "more";
  label: string;
  icon: LucideIcon;
  // Modules that do not exist yet: shown, but they cannot be opened.
  soon?: true;
}

// A tab that opens a page: not "Más" and not one of the modules to come.
function isPage(tab: Tab): tab is Tab & { id: NavigableModuleId } {
  return tab.id === "radar" || tab.id === "home";
}

// Left to right, with Inicio in the middle.
const TABS: readonly Tab[] = [
  { id: "radar", label: "Radar", icon: Radar },
  { id: "tech", label: "Tech Radar", icon: Cpu, soon: true },
  { id: "home", label: "Inicio", icon: House },
  { id: "finance", label: "Finanzas", icon: Wallet, soon: true },
  { id: "more", label: "Más", icon: LayoutGrid },
];
const MORE_INDEX = TABS.findIndex((tab) => tab.id === "more");

interface TabBarLedProps {
  activeId: NavigableModuleId;
  onNavigate: (id: NavigableModuleId) => void;
  // Cuts straight to the new tab. By default it follows the browser's setting.
  reducedMotion?: boolean;
}

const FADE = `opacity ${String(STEP_MS)}ms ${EASE}`;
const GLOW = "drop-shadow(0 0 3px var(--signal)) drop-shadow(0 0 11px var(--signal-glow))";

function fade(opacity: number) {
  return { opacity, transition: FADE };
}

// What the animation draws in each phase, in two layers: the tabs (the page's background) and
// the lights over them. Between changes only the active tab and its LED.
function Indicator({ motion }: { motion: Motion }) {
  const { settled, from, phase } = motion;
  const ids = { led: useId(), travel: useId(), entry: useId() };
  const showingFrom = phase < 2;
  const index = showingFrom ? from : settled;
  const tabOpacity = phase === 2 ? 0.6 : 1;
  const ledOpacity = phase === 0 || phase === LAST_PHASE ? 1 : 0.5;
  const entrySide = from < settled ? "left" : "right";
  const box = travelBox(from, settled);

  return (
    <>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${String(BAR_WIDTH)} ${String(BAR_HEIGHT)}`}
        className="pointer-events-none absolute inset-0 size-full"
      >
        <path
          data-part="tab"
          data-index={index}
          d={tabPath(index)}
          fill="var(--bg)"
          style={fade(tabOpacity)}
        />
      </svg>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${String(BAR_WIDTH)} ${String(BAR_HEIGHT)}`}
        className="pointer-events-none absolute inset-0 size-full"
        style={{ filter: GLOW }}
      >
        <defs>
          <linearGradient
            id={ids.led}
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1="0"
            y2={BAR_HEIGHT}
          >
            <stop offset="0" style={{ stopColor: "var(--signal)" }} />
            <stop offset="0.7" style={{ stopColor: "var(--signal)" }} />
            <stop offset="1" style={{ stopColor: "var(--signal-glow)" }} />
          </linearGradient>
          <linearGradient id={ids.travel} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style={{ stopColor: "var(--signal)", stopOpacity: 0 }} />
            <stop offset="0.25" style={{ stopColor: "var(--signal)" }} />
            <stop offset="0.75" style={{ stopColor: "var(--signal)" }} />
            <stop offset="1" style={{ stopColor: "var(--signal)", stopOpacity: 0 }} />
          </linearGradient>
          <linearGradient
            id={ids.entry}
            x1={entrySide === "right" ? 1 : 0}
            x2={entrySide === "right" ? 0 : 1}
            y1="1"
            y2="0"
          >
            <stop offset="0" style={{ stopColor: "var(--signal)", stopOpacity: 0 }} />
            <stop offset="0.55" style={{ stopColor: "var(--signal)" }} />
          </linearGradient>
        </defs>
        <path
          data-part="led"
          data-index={index}
          d={ledPath(index)}
          fill="none"
          stroke={`url(#${ids.led})`}
          strokeWidth={LED_STROKE}
          style={fade(ledOpacity)}
        />
        {phase === 1 && <rect data-part="travel" {...box} fill={`url(#${ids.travel})`} />}
        {phase === 2 && (
          <path
            data-part="entry"
            data-index={settled}
            d={entryPath(settled, entrySide)}
            fill="none"
            stroke={`url(#${ids.entry})`}
            strokeWidth={LED_STROKE}
            strokeLinecap="round"
          />
        )}
      </svg>
    </>
  );
}

function TabButton({
  tab,
  active,
  current,
  expanded,
  onSelect,
}: {
  tab: Tab;
  // `active` is the look (it lags during the animation); `current` is the page.
  active: boolean;
  current: boolean;
  // Only the "Más" tab: whether its sheet is open.
  expanded?: boolean;
  onSelect: () => void;
}) {
  const { icon: Icon, label, soon } = tab;
  const tone = soon ? "text-text-subtle" : "text-text-muted";
  const content = (
    <>
      <Icon size={18} aria-hidden="true" className={active ? "text-nav-active-icon" : tone} />
      <span
        className={`mt-[9px] font-sans text-xs leading-[14px] whitespace-nowrap ${active ? "font-semibold text-text" : `font-medium ${tone}`}`}
      >
        {label}
      </span>
    </>
  );
  const BUTTON =
    "flex h-full w-full flex-col items-center rounded-[24px] pt-[15px] outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-inset";

  if (soon) {
    return (
      <button type="button" disabled aria-label={`${label}, pronto`} className={BUTTON}>
        {content}
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-current={current ? "page" : undefined}
      aria-expanded={expanded}
      aria-haspopup={expanded === undefined ? undefined : "dialog"}
      onClick={onSelect}
      className={BUTTON}
    >
      {content}
    </button>
  );
}

// The floating bar at the bottom of the screen below 768 px: Radar, Tech Radar, Inicio, Finanzas
// and Más. The active tab is a notch in the page's background with a LED around it. "Más" opens
// the sheet with the modules to come, and the LED stays on it while the sheet is open.
export function TabBarLed({ activeId, onNavigate, reducedMotion }: TabBarLedProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const page = TABS.findIndex((tab) => tab.id === activeId);
  const motion = useLedMotion(moreOpen ? MORE_INDEX : page, reducedMotion);
  const visuallyActive = motion.phase < 2 ? motion.from : motion.settled;

  const select = (tab: Tab) => () => {
    if (tab.id === "more") {
      setMoreOpen(!moreOpen);
      return;
    }
    if (isPage(tab)) {
      setMoreOpen(false);
      onNavigate(tab.id);
    }
  };

  return (
    <>
      {moreOpen && (
        <MoreSheet
          onClose={() => {
            setMoreOpen(false);
          }}
        />
      )}
      <nav
        aria-label="Módulos"
        data-phase={motion.phase === LAST_PHASE ? "settled" : motion.phase}
        className="fixed bottom-[calc(20px+env(safe-area-inset-bottom))] left-1/2 z-40 h-16 w-[358px] -translate-x-1/2 rounded-[32px] bg-surface shadow-glass"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <span className="absolute inset-0 rounded-[inherit] border border-border" />
          <Indicator motion={motion} />
        </div>
        <ul className="relative flex h-full px-3">
          {TABS.map((tab, index) => (
            <li key={tab.id} style={{ width: SLOT_WIDTH }}>
              <TabButton
                tab={tab}
                active={index === visuallyActive}
                current={tab.id === activeId}
                expanded={tab.id === "more" ? moreOpen : undefined}
                onSelect={select(tab)}
              />
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
