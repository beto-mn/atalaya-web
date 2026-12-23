import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// The class-name helper that the EvilCharts components import.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
