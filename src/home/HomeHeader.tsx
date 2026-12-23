import { formatEyebrowDay } from "../radar/format";

// The header of Inicio, with the look of the radar's. It has no API status or theme toggle yet:
// they belong to the shared page header of the shell.
export function HomeHeader({ now }: { now: Date }) {
  return (
    <header className="flex flex-col gap-1.5">
      <p className="font-sans text-xs font-semibold tracking-[1.4px] text-signal">
        {`ATALAYA · ${formatEyebrowDay(now)}`}
      </p>
      <h1 className="font-display text-2xl text-text">Inicio</h1>
    </header>
  );
}
