import { TriangleAlert } from "lucide-react";

import type { RadarSummary } from "../api/radar";
import { failureParts, failureTitle, SOURCES_CONFIG_TITLE } from "../radar/sourceStatus";
import { PillButton } from "./PillButton";

interface SourceAlertProps {
  sources: RadarSummary["sources"];
  now: Date;
  onSeeSources: () => void;
}

// A part of the detail is the name of a source (plain text) or a code or a time (in danger).
interface Detail {
  text: string;
  kind: "name" | "code";
}

// What the strip says: a source failed, or core cannot read the sources file (the status is
// then its code and no source is listed).
function alertText({ sources, now }: Pick<SourceAlertProps, "sources" | "now">): {
  title: string;
  details: Detail[];
} {
  if (sources.status !== "ok") {
    return { title: SOURCES_CONFIG_TITLE, details: [{ text: sources.status, kind: "code" }] };
  }
  const [name, ...rest] = failureParts(sources.failing, now);
  const details: Detail[] = [
    ...(name === undefined ? [] : [{ text: name, kind: "name" as const }]),
    ...rest.map((text) => ({ text, kind: "code" as const })),
  ];
  return { title: failureTitle(sources.error_count), details };
}

const DETAIL_LOOK = {
  name: "font-sans text-sm text-text-muted",
  code: "font-mono text-xs text-danger",
} as const;

// The strip above the cards. It is drawn only when something is wrong with the sources. Under
// 768 px it has two lines: the icon, the count and the button, and under them the detail. From
// 768 px up it is one line.
export function SourceAlert({ sources, now, onSeeSources }: SourceAlertProps) {
  if (sources.status === "ok" && sources.error_count === 0) {
    return null;
  }
  const { title, details } = alertText({ sources, now });
  return (
    <div
      role="alert"
      className="flex flex-col gap-1.5 rounded-[20px] border border-danger bg-surface py-3 pr-3 pl-4 md:flex-row md:items-center md:gap-3 md:py-2.5"
    >
      <div className="flex items-center gap-3 md:contents">
        <span
          aria-hidden="true"
          className="flex size-7 shrink-0 items-center justify-center rounded-full border border-danger"
        >
          <TriangleAlert size={14} className="text-danger" />
        </span>
        <span className="flex-1 font-sans text-base font-semibold text-text md:flex-none">
          {title}
        </span>
        <div className="md:order-last">
          <PillButton variant="ghost" onClick={onSeeSources}>
            Ver fuentes →
          </PillButton>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-10 md:flex-1 md:pl-0">
        {details.map(({ text, kind }, index) => (
          <span key={index} className="contents">
            <span
              aria-hidden="true"
              className={`font-sans text-sm text-text-subtle ${index === 0 ? "hidden md:inline" : ""}`}
            >
              {" · "}
            </span>
            <span className={DETAIL_LOOK[kind]}>{text}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
