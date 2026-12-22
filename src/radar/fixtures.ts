import type { RadarItemData } from "./types";

// Items like the ones core produces, with invented data. Dates are built from local time, so
// the tests do not depend on the machine's time zone.
export const NOW = new Date(2026, 11, 21, 9, 30);
const at = (day: number, hour = 12, minute = 0) =>
  new Date(2026, 11, day, hour, minute).toISOString();

// A YouTube video read by the daily capture: every field filled.
export const VIDEO: RadarItemData = {
  id: "item-video",
  platform: "youtube",
  market: "us",
  account: "@canal.ejemplo",
  url: "https://www.youtube.com/watch?v=abc123",
  title: "Cómo armamos un set de grabación con 300 dólares",
  excerpt: "Recorrido por luces, audio y fondo con piezas baratas.",
  format: "long_video",
  approx_traffic: null,
  duration_s: 768,
  published_at: at(14),
  captured_at: at(21, 7, 2),
  metrics: { views: 48_200, likes: 3100, comments: 412, read_at: at(21, 7, 2) },
  outlier_ratio: 4.4,
  origin: "auto",
  note: null,
  state: "unreviewed",
};

// A Google Trends entry: it has traffic, not views.
export const TREND: RadarItemData = {
  id: "item-trend",
  platform: "google_trends",
  market: "us",
  account: "Tendencias Ejemplo",
  url: "https://trends.example.com/lampara",
  title: '"lámpara de escritorio minimal" +350 %',
  excerpt: "Búsqueda en alza en las últimas 24 horas.",
  format: "trend",
  approx_traffic: "50K+",
  duration_s: null,
  published_at: at(12),
  captured_at: at(21, 7, 2),
  metrics: { views: null, likes: null, comments: null, read_at: null },
  outlier_ratio: null,
  origin: "auto",
  note: null,
  state: "unreviewed",
};

// What `POST /api/radar/items` stores: only the link, the platform and the note.
export const MANUAL: RadarItemData = {
  id: "item-manual",
  platform: "instagram",
  market: null,
  account: null,
  url: "https://www.instagram.com/p/Est4dio789/",
  title: null,
  excerpt: null,
  format: null,
  approx_traffic: null,
  duration_s: null,
  published_at: null,
  captured_at: at(15, 10, 30),
  metrics: { views: null, likes: null, comments: null, read_at: null },
  outlier_ratio: null,
  origin: "manual",
  note: "estructura del carrusel para adaptar",
  state: "unreviewed",
};
