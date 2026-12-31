import { useState } from "react";

import { HomePage } from "./home/HomePage";
import { hasRadarParams, parseFilters, type RadarFilters } from "./radar/filters";
import { RadarPage } from "./radar/RadarPage";
import { useRadarFilters } from "./radar/useRadarFilters";
import type { NavigableModuleId } from "./shell/modules";
import { SidebarLed } from "./shell/SidebarLed";
import { TabBarLed } from "./shell/TabBarLed";
import { useNarrowViewport } from "./shell/useNarrowViewport";

// A URL with parameters of the radar is a shared or reloaded radar view; any other opens Inicio.
function firstModule(): NavigableModuleId {
  return hasRadarParams(new URLSearchParams(window.location.search)) ? "radar" : "home";
}

const NO_FILTERS = parseFilters(new URLSearchParams());

// The shell: the floating sidebar (the tab bar below 768 px) and the content area. The area has
// the page background (the glass of the section bar takes its tone from the first ancestor that
// paints one). Inicio and the radar are the modules they can open. Below 768 px the content takes
// the whole width and leaves room under it for the tab bar and the safe area of the screen.
export function App() {
  const [module, setModule] = useState<NavigableModuleId>(firstModule);
  const [, setFilters] = useRadarFilters();
  const narrow = useNarrowViewport();

  const openRadar = (filters: RadarFilters) => {
    setFilters(filters);
    setModule("radar");
  };
  const navigate = (id: NavigableModuleId) => {
    if (id === "home") {
      // Inicio has no filters: leaving the URL as the radar left it would reopen the radar.
      setFilters(NO_FILTERS);
    }
    setModule(id);
  };

  return (
    <div className="flex h-dvh bg-bg text-text">
      {!narrow && <SidebarLed activeId={module} onNavigate={navigate} />}
      <div className="relative min-w-0 flex-1 overflow-hidden bg-bg">
        <main className="relative h-full overflow-y-auto px-10 py-8 max-md:px-4 max-md:pt-4 max-md:pb-[calc(104px+env(safe-area-inset-bottom))]">
          {module === "home" ? <HomePage onOpenRadar={openRadar} /> : <RadarPage />}
        </main>
      </div>
      {narrow && <TabBarLed activeId={module} onNavigate={navigate} />}
    </div>
  );
}
