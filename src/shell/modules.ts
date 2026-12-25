import {
  Cpu,
  House,
  LayoutGrid,
  MessageSquare,
  Radar,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface Module {
  id: string;
  label: string;
  icon: LucideIcon;
  // Modules that do not exist yet show "Pronto" and cannot be opened.
  soon?: true;
}

export const MODULES = [
  { id: "home", label: "Inicio", icon: House },
  { id: "radar", label: "Radar de contenido", icon: Radar },
  { id: "tech", label: "Tech Radar", icon: Cpu, soon: true },
  { id: "finance", label: "Finanzas", icon: Wallet, soon: true },
  { id: "chat", label: "Chat", icon: MessageSquare, soon: true },
  { id: "hub", label: "Hub", icon: LayoutGrid, soon: true },
] as const satisfies readonly Module[];

export type ModuleId = (typeof MODULES)[number]["id"];
// The modules that can be opened: the ones without `soon`.
export type NavigableModuleId = "home" | "radar";

export const VERSION_LABEL = "v0.1 · local";
