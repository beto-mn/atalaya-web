import type { RadarItem } from "../api/radar";

export type { ItemFormat, ItemState, Market, Platform } from "./filters";

export type PriorityStatus = RadarItem["priority_status"];

// The fields of core's radar item that the row draws, with core's names and values. A full
// item from the API is accepted as is.
export type RadarItemData = Pick<
  RadarItem,
  | "id"
  | "platform"
  | "market"
  | "account"
  | "url"
  | "title"
  | "excerpt"
  | "format"
  | "approx_traffic"
  | "duration_s"
  | "published_at"
  | "captured_at"
  | "metrics"
  | "outlier_ratio"
  | "origin"
  | "note"
  | "state"
>;
