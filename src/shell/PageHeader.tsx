import { ApiStatus } from "./ApiStatus";
import { MobileHeader } from "./MobileHeader";
import { ThemeToggle } from "./ThemeToggle";
import { useNarrowViewport } from "./useNarrowViewport";

interface PageHeaderProps {
  // The small line over the title.
  eyebrow: string;
  title: string;
}

// The header of every module view: the title block takes the free width and the API status and
// the theme toggle sit at the right. Below 768 px it is the mobile header instead, with the same
// two controls in its place at the right (the toggle with a larger touch area).
export function PageHeader({ eyebrow, title }: PageHeaderProps) {
  const narrow = useNarrowViewport();
  if (narrow) {
    return (
      <MobileHeader
        eyebrow={eyebrow}
        title={title}
        actions={
          <>
            <ApiStatus />
            <ThemeToggle touchArea />
          </>
        }
      />
    );
  }
  return (
    <header className="flex items-center gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="font-sans text-xs font-semibold tracking-[1.4px] text-signal">{eyebrow}</p>
        <h1 className="font-display text-2xl text-text">{title}</h1>
      </div>
      <ApiStatus />
      <ThemeToggle />
    </header>
  );
}
