import { useState } from "react";

import { HomePage } from "./home/HomePage";
import { hasRadarParams, parseFilters, type RadarFilters } from "./radar/filters";
import { RadarPage } from "./radar/RadarPage";
import { useRadarFilters } from "./radar/useRadarFilters";
import { SidebarLed, type NavigableModuleId } from "./shell/SidebarLed";

// A URL with parameters of the radar is a shared or reloaded radar view; any other opens Inicio.
function firstModule(): NavigableModuleId {
  return hasRadarParams(new URLSearchParams(window.location.search)) ? "radar" : "home";
}

const NO_FILTERS = parseFilters(new URLSearchParams());

// The shell: the floating sidebar and the content area. The area has the page background (the
// glass of the section bar takes its tone from the first ancestor that paints one). Inicio and
// the radar are the modules the sidebar can open.
export function App() {
  const [module, setModule] = useState<NavigableModuleId>(firstModule);
  const [, setFilters] = useRadarFilters();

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
    <div className="flex h-screen bg-bg text-text">
      <SidebarLed activeId={module} onNavigate={navigate} />
      <div className="relative min-w-0 flex-1 overflow-hidden bg-bg">
        <main className="relative h-full overflow-y-auto px-10 py-8">
          {module === "home" ? <HomePage onOpenRadar={openRadar} /> : <RadarPage />}
        </main>
      </div>
    </div>
  );
}
