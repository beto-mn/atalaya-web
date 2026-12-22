import { Archive, Inbox, Lightbulb, List, Rss, type LucideIcon } from "lucide-react";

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
}

// The glass bar of the radar's sections. A section with a count reads "Nuevos · 138"; one whose
// count is not known (loading, or its request failed) reads as its name alone.
export function SectionBar({ active, counts, onSelect }: SectionBarProps) {
  // The bar is as wide as its content, at the left, and keeps its own height.
  return (
    <div className="flex">
      <GlassBar label="Secciones del radar">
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
