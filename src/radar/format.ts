import type { ItemFormat, ItemState, Market, Platform, RadarItemData } from "./types";

const PLATFORM_NAMES: Record<Platform, string> = {
  youtube: "YouTube",
  web: "Web",
  google_trends: "Google Trends",
  instagram: "Instagram",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  x: "X",
  creative_center: "Creative Center",
};

const MARKET_NAMES: Record<Market, string> = { us: "EE. UU.", cn: "China", mx: "México" };

const FORMAT_NAMES: Record<ItemFormat, string> = {
  long_video: "Video largo",
  short: "Short",
  article: "Artículo",
  podcast: "Podcast",
  post: "Publicación",
  carousel: "Carrusel",
  trend: "Tendencia",
};

const STATE_NAMES: Record<ItemState, string> = {
  unreviewed: "Nuevo",
  idea: "Idea",
  discarded: "Descartado",
};

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// A hit is an item that got at least 3 times its account's average (core's threshold).
export const HIT_THRESHOLD = 3;
export const NO_VALUE = "—";

export function platformName(platform: Platform): string {
  return PLATFORM_NAMES[platform];
}

export function marketName(market: Market): string {
  return MARKET_NAMES[market];
}

export function formatName(format: ItemFormat): string {
  return FORMAT_NAMES[format];
}

export function stateName(state: ItemState): string {
  return STATE_NAMES[state];
}

// "YouTube · EE. UU.", or just "Instagram" when the item has no market.
export function sourceLine(platform: Platform, market: Market | null): string {
  const name = PLATFORM_NAMES[platform];
  return market === null ? name : `${name} · ${MARKET_NAMES[market]}`;
}

// 412 → "412", 48200 → "48.2 K", 120000 → "120 K", 1500000 → "1.5 M".
export function formatCount(value: number | null): string {
  if (value === null) {
    return NO_VALUE;
  }
  if (value < 1000) {
    return String(value);
  }
  const unit =
    value >= 999_500 ? { divisor: 1_000_000, suffix: "M" } : { divisor: 1000, suffix: "K" };
  const scaled = value / unit.divisor;
  const text = Number(scaled.toFixed(1)) >= 100 ? String(Math.round(scaled)) : scaled.toFixed(1);
  return `${text} ${unit.suffix}`;
}

const pad = (value: number) => String(value).padStart(2, "0");

// 768 → "12:48", 42 → "0:42", 3723 → "1:02:03".
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return hours > 0
    ? `${String(hours)}:${pad(minutes)}:${pad(rest)}`
    : `${String(minutes)}:${pad(rest)}`;
}

// Today shows the time ("hoy 07:02"); any other day shows the date ("15 dic").
export function formatMoment(iso: string, now: Date): string {
  const moment = new Date(iso);
  const sameDay =
    moment.getFullYear() === now.getFullYear() &&
    moment.getMonth() === now.getMonth() &&
    moment.getDate() === now.getDate();
  return sameDay
    ? `hoy ${pad(moment.getHours())}:${pad(moment.getMinutes())}`
    : `${String(moment.getDate())} ${MONTHS[moment.getMonth()] ?? ""}`;
}

// "LUNES 15 DIC": the day of the eyebrow of Inicio.
export function formatEyebrowDay(now: Date): string {
  const weekday = WEEKDAYS[now.getDay()] ?? "";
  const month = MONTHS[now.getMonth()] ?? "";
  return `${weekday} ${String(now.getDate())} ${month}`.toUpperCase();
}

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

// How long before `now` something happened: "hace 12 min", "hace 3 h", "hace 2 d". Under a
// minute, and a moment that is ahead of the clock, say "hace un momento".
export function formatAgo(iso: string, now: Date): string {
  const elapsed = now.getTime() - new Date(iso).getTime();
  if (elapsed < MINUTE_MS) {
    return "hace un momento";
  }
  if (elapsed < HOUR_MS) {
    return `hace ${String(Math.floor(elapsed / MINUTE_MS))} min`;
  }
  if (elapsed < DAY_MS) {
    return `hace ${String(Math.floor(elapsed / HOUR_MS))} h`;
  }
  return `hace ${String(Math.floor(elapsed / DAY_MS))} d`;
}

// How many whole days before `now` something happened, for the rows of Inicio: "hoy",
// "hace 1 día", "hace 2 días". A moment that is ahead of the clock is "hoy" too.
export function formatDaysAgo(iso: string, now: Date): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / DAY_MS);
  if (days < 1) {
    return "hoy";
  }
  return `hace ${String(days)} ${days === 1 ? "día" : "días"}`;
}

// "Video largo · 12:48 · publicado 14 dic · leído hoy 07:02". A part the item lacks is left
// out; the last one is always there: when it was read, or else when it was captured.
export function itemMeta(item: RadarItemData, now: Date): string {
  const parts: string[] = [];
  if (item.format !== null) {
    parts.push(FORMAT_NAMES[item.format]);
  }
  if (item.duration_s !== null) {
    parts.push(formatDuration(item.duration_s));
  }
  if (item.published_at !== null) {
    parts.push(`publicado ${formatMoment(item.published_at, now)}`);
  }
  parts.push(
    item.metrics.read_at === null
      ? `capturado ${formatMoment(item.captured_at, now)}`
      : `leído ${formatMoment(item.metrics.read_at, now)}`,
  );
  return parts.join(" · ");
}

export type Outlier =
  | { kind: "hit"; value: string; caption: string }
  | { kind: "normal"; value: string; caption: string }
  | { kind: "none"; value: string; caption: string };

export function describeOutlier(ratio: number | null): Outlier {
  if (ratio === null) {
    return { kind: "none", value: NO_VALUE, caption: "sin datos" };
  }
  const value = `${ratio.toFixed(1)}×`;
  return ratio >= HIT_THRESHOLD
    ? { kind: "hit", value, caption: "pegó" }
    : { kind: "normal", value, caption: "vs. su cuenta" };
}
