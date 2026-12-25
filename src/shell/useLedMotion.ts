import { useEffect, useState } from "react";

import { prefersReducedMotion } from "./capabilities";

// The change of item lasts 240 ms in four steps: 0 the old item is active; 80 its LED
// dims and a light runs along the edge; 160 the light enters the new tab, which is
// at 60 %; 240 the new item is active.
export const STEP_MS = 80;
export const LAST_PHASE = 3;
export const EASE = "cubic-bezier(0.2, 0, 0, 1)";

export interface Motion {
  settled: number;
  from: number;
  phase: number;
}

// Re-targets the animation during render when the active item changes (the documented way
// to reset state on a prop change), and advances one phase every 80 ms. `reducedMotion` cuts
// straight to the new item; by default it follows the browser's setting, read once.
export function useLedMotion(active: number, reducedMotion?: boolean): Motion {
  const [browserReduced] = useState(() => reducedMotion === undefined && prefersReducedMotion());
  const reduced = reducedMotion ?? browserReduced;
  const [motion, setMotion] = useState<Motion>({
    settled: active,
    from: active,
    phase: LAST_PHASE,
  });

  let current = motion;
  if (motion.settled !== active) {
    current = reduced
      ? { settled: active, from: active, phase: LAST_PHASE }
      : { settled: active, from: motion.settled, phase: 0 };
    setMotion(current);
  }

  const { settled, phase } = current;
  useEffect(() => {
    if (phase === LAST_PHASE) {
      return;
    }
    const timer = setTimeout(() => {
      setMotion((previous) => ({ ...previous, phase: previous.phase + 1 }));
    }, STEP_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [settled, phase]);

  return current;
}
