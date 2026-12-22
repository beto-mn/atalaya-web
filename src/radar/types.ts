// The fields of core's radar item that the row draws, with core's names and values. A full
// item from the API (or its generated type) is accepted as is.
export type Platform =
  | "youtube"
  | "web"
  | "google_trends"
  | "instagram"
  | "tiktok"
  | "linkedin"
  | "x"
  | "creative_center";
export type Market = "us" | "cn" | "mx";
export type ItemFormat =
  "long_video" | "short" | "article" | "podcast" | "post" | "carousel" | "trend";
export type ItemState = "unreviewed" | "idea" | "discarded";

export interface RadarItemData {
  id: string;
  platform: Platform;
  market: Market | null;
  account: string | null;
  url: string;
  title: string | null;
  excerpt: string | null;
  format: ItemFormat | null;
  approx_traffic: string | null;
  duration_s: number | null;
  published_at: string | null;
  captured_at: string;
  metrics: {
    views: number | null;
    likes: number | null;
    comments: number | null;
    read_at: string | null;
  };
  outlier_ratio: number | null;
  origin: "auto" | "manual";
  note: string | null;
  state: ItemState;
}
