import { useState, type ComponentType } from "react";

import { RadarPage } from "./radar/RadarPage";
import { SidebarLed, type NavigableModuleId } from "./shell/SidebarLed";

// The view of each module the sidebar can open.
const VIEWS: Record<NavigableModuleId, ComponentType> = { radar: RadarPage };

// The shell: the floating sidebar and the content area. The area has the page background (the
// glass of the section bar takes its tone from the first ancestor that paints one). Only the
// radar exists, so it is the only module the sidebar can open.
export function App() {
  const [module, setModule] = useState<NavigableModuleId>("radar");
  const View = VIEWS[module];
  return (
    <div className="flex h-screen bg-bg text-text">
      <SidebarLed activeId={module} onNavigate={setModule} />
      <div className="relative min-w-0 flex-1 overflow-hidden bg-bg">
        <main className="relative h-full overflow-y-auto px-10 py-8">
          <View />
        </main>
      </div>
    </div>
  );
}
