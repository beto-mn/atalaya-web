import { Archive, Inbox, Lightbulb, List, Plus, Rss, type LucideIcon } from "lucide-react";

import { BarItem } from "../shell/BarItem";
import { GlassBar } from "../shell/GlassBar";
import { useNarrowViewport } from "../shell/useNarrowViewport";
import { SECTIONS, type Section } from "./filters";
import type { RadarCounts } from "./useRadarCounts";

const SECTION_ITEMS: Record<Section, { label: string; icon: LucideIcon }> = {
  new: { label: "Nuevos", icon: Inbox },
  ideas: { label: "Ideas", icon: Lightbulb },
  discarded: { label: "Descartados", icon: Archive },
  all: { label: "Todos", icon: List },
  sources: { label: "Fuentes", icon: Rss },
};

interface SectionBarProps {
  active: Section;
  counts: RadarCounts;
  onSelect: (section: Section) => void;
  // "Capturar link": opens the form that captures a link by hand.
  onCapture: () => void;
}

const CAPTURE_BUTTON =
  "flex items-center rounded-full bg-action font-sans font-semibold text-action-fg shadow-[0_0_16px_var(--action-glow)] outline-none focus-visible:ring-2 focus-visible:ring-signal";

// What a compact tab shows next to its icon: the name of the active one, with no count (the
// count is in its accessible name), and under the icon of the others their count, or for "Fuentes",
// which has none, its name. A count that is not known reads "—".
function caption(section: Section, count: number | string | undefined, active: boolean) {
  const { label } = SECTION_ITEMS[section];
  if (active) {
    return label;
  }
  if (section === "sources") {
    return <span className="font-sans text-xs">{label}</span>;
  }
  return <span className="font-mono text-xs">{typeof count === "number" ? count : "—"}</span>;
}

// The glass bar of the radar's sections. A section with a count reads "Nuevos · 138"; one whose
// count is not known (loading, or its request failed) reads as its name alone. After the tabs
// comes the primary button of the bar, "Capturar link". Below 768 px the bar is the compact one:
// the active tab keeps its name, the others shrink to an icon with their count, and the
// button is a round "+".
export function SectionBar({ active, counts, onSelect, onCapture }: SectionBarProps) {
  const compact = useNarrowViewport();
  const action = compact ? (
    <button
      type="button"
      aria-label="Capturar link"
      onClick={onCapture}
      className={`${CAPTURE_BUTTON} relative size-[42px] shrink-0 justify-center before:absolute before:-inset-px before:content-['']`}
    >
      <Plus size={18} aria-hidden="true" />
    </button>
  ) : (
    <button
      type="button"
      onClick={onCapture}
      className={`${CAPTURE_BUTTON} gap-1.5 px-3.5 py-2 text-base`}
    >
      Capturar link
      <Plus size={14} aria-hidden="true" />
    </button>
  );
  // The bar is as wide as its content, at the left, and keeps its own height.
  return (
    <div className="flex">
      <GlassBar label="Secciones del radar" compact={compact} action={action}>
        {SECTIONS.map((section) => {
          const { label, icon } = SECTION_ITEMS[section];
          const count = section === "sources" ? undefined : counts[section];
          return (
            <BarItem
              key={section}
              icon={icon}
              label={typeof count === "number" ? `${label} · ${String(count)}` : label}
              active={section === active}
              compact={compact}
              caption={caption(section, count, section === active)}
              onSelect={() => {
                onSelect(section);
              }}
            />
          );
        })}
      </GlassBar>
    </div>
  );
}
