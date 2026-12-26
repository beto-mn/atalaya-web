import { formatEyebrowDay } from "../radar/format";
import { MobileHeader } from "../shell/MobileHeader";
import { useNarrowViewport } from "../shell/useNarrowViewport";

// The header of Inicio, with the look of the radar's; below 768 px, the mobile header. It has no
// API status or theme toggle yet: they belong to the shared page header of the shell.
export function HomeHeader({ now }: { now: Date }) {
  const narrow = useNarrowViewport();
  const eyebrow = `ATALAYA · ${formatEyebrowDay(now)}`;
  if (narrow) {
    return <MobileHeader eyebrow={eyebrow} title="Inicio" />;
  }
  return (
    <header className="flex flex-col gap-1.5">
      <p className="font-sans text-xs font-semibold tracking-[1.4px] text-signal">{eyebrow}</p>
      <h1 className="font-display text-2xl text-text">Inicio</h1>
    </header>
  );
}
