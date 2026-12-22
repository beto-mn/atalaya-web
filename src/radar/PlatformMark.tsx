import { Globe, Palette, TrendingUp } from "lucide-react";
import type { CSSProperties } from "react";

import { BrandLogo } from "./BrandLogo";
import { platformName } from "./format";
import type { Platform } from "./types";

// The token family of each platform in the theme (`--platform-<key>` and `-glow`).
const TOKEN_KEY: Record<Exclude<Platform, "creative_center">, string> = {
  youtube: "youtube",
  instagram: "instagram",
  tiktok: "tiktok",
  x: "x",
  linkedin: "linkedin",
  web: "web",
  google_trends: "trends",
};

// A 24 px disc whose outline fades at both ends, lit in the platform's color. The logo is 14 px
// and takes the same color. `--mark` and `--mark-glow` carry the colors to the classes.
const MARK =
  "fade-outline flex size-6 shrink-0 items-center justify-center rounded-full text-(--mark) [--fade-outline-color:var(--mark)] shadow-[0_0_10px_var(--mark-glow)]";
// Creative Center has no brand color: a neutral disc with the muted text color.
const NEUTRAL_MARK =
  "fade-outline flex size-6 shrink-0 items-center justify-center rounded-full text-text-muted [--fade-outline-color:var(--text-muted)] [--fade-outline-fill:var(--surface-2)] shadow-[0_0_10px_var(--border)]";
const GENERIC_ICON = "drop-shadow-[0_0_2px_var(--mark)]";

function Logo({ platform }: { platform: Exclude<Platform, "creative_center"> }) {
  switch (platform) {
    case "web":
      return <Globe size={14} aria-hidden="true" className={GENERIC_ICON} />;
    case "google_trends":
      return <TrendingUp size={14} aria-hidden="true" className={GENERIC_ICON} />;
    default:
      return <BrandLogo name={platform} />;
  }
}

export function PlatformMark({ platform }: { platform: Platform }) {
  const label = platformName(platform);
  if (platform === "creative_center") {
    return (
      <span role="img" aria-label={label} data-platform={platform} className={NEUTRAL_MARK}>
        <Palette size={14} aria-hidden="true" />
      </span>
    );
  }
  const key = TOKEN_KEY[platform];
  const colors = {
    "--mark": `var(--platform-${key})`,
    "--mark-glow": `var(--platform-${key}-glow)`,
  } as CSSProperties;
  return (
    <span role="img" aria-label={label} data-platform={platform} className={MARK} style={colors}>
      <Logo platform={platform} />
    </span>
  );
}
