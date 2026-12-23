import { Archive, Inbox, Lightbulb, List, Plus, Rss, type LucideIcon } from "lucide-react";

import { BarItem } from "../shell/BarItem";
import { GlassBar } from "../shell/GlassBar";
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

// The glass bar of the radar's sections. A section with a count reads "Nuevos · 138"; one whose
// count is not known (loading, or its request failed) reads as its name alone. After the tabs
// comes the primary button of the bar, "Capturar link".
export function SectionBar({ active, counts, onSelect, onCapture }: SectionBarProps) {
  // The bar is as wide as its content, at the left, and keeps its own height.
  return (
    <div className="flex">
      <GlassBar
        label="Secciones del radar"
        action={
          <button
            type="button"
            onClick={onCapture}
            className="flex items-center gap-1.5 rounded-full bg-action px-3.5 py-2 font-sans text-base font-semibold text-action-fg shadow-[0_0_16px_var(--action-glow)] outline-none focus-visible:ring-2 focus-visible:ring-signal"
          >
            Capturar link
            <Plus size={14} aria-hidden="true" />
          </button>
        }
      >
        {SECTIONS.map((section) => {
          const { label, icon } = SECTION_ITEMS[section];
          const count = section === "sources" ? undefined : counts[section];
          return (
            <BarItem
              key={section}
              icon={icon}
              label={typeof count === "number" ? `${label} · ${String(count)}` : label}
              active={section === active}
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
