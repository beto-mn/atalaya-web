import { describe, expect, it } from "vitest";

import { parseFilters, serializeFilters, type RadarFilters } from "./filters";

const DEFAULTS: RadarFilters = { hitsOnly: false, sort: "recent" };

function parse(search: string) {
  return parseFilters(new URLSearchParams(search));
}

describe("parseFilters", () => {
  it("gives sort=recent and no filters when the URL has no parameters", () => {
    expect(parse("")).toEqual(DEFAULTS);
  });

  it("reads every filter and the order", () => {
    const search =
      "market=mx&platform=youtube&account=Example+Channel&format=short&state=idea" +
      "&since=2026-12-01T00%3A00%3A00%2B00%3A00&hits_only=true&sort=hits";

    expect(parse(search)).toEqual({
      market: "mx",
      platform: "youtube",
      account: "Example Channel",
      format: "short",
      state: "idea",
      since: "2026-12-01T00:00:00+00:00",
      hitsOnly: true,
      sort: "hits",
    });
  });

  it("ignores a market, platform, format or state that is not in core's lists", () => {
    expect(parse("market=br&platform=myspace&format=reel&state=archived")).toEqual(DEFAULTS);
    expect(parse("market=&platform=&format=&state=")).toEqual(DEFAULTS);
  });

  it("ignores an empty account", () => {
    expect(parse("account=")).toEqual(DEFAULTS);
  });

  it.each([
    ["a date without a time", "2026-12-01"],
    ["a date and time without a timezone", "2026-12-01T00:00:00"],
    ["text that is not a date", "last-week"],
    ["a date that does not exist", "2026-13-45T00:00:00Z"],
    ["a Unix timestamp", "1765886400"],
    ["an offset whose plus sign was read as a space", "2026-12-01T00:00:00 00:00"],
  ])("ignores a since that is %s", (_name, since) => {
    expect(parse(`since=${encodeURIComponent(since)}`)).toEqual(DEFAULTS);
  });

  it("accepts a since in UTC and with an offset", () => {
    expect(parse("since=2026-12-01T10:30:00Z").since).toBe("2026-12-01T10:30:00Z");
    expect(parse("since=2026-12-01T10:30:00.500-06:00").since).toBe(
      "2026-12-01T10:30:00.500-06:00",
    );
  });

  it("reads hits_only as on only when it is true", () => {
    expect(parse("hits_only=true").hitsOnly).toBe(true);
    expect(parse("hits_only=false").hitsOnly).toBe(false);
    expect(parse("hits_only=1").hitsOnly).toBe(false);
    expect(parse("hits_only=yes").hitsOnly).toBe(false);
  });

  it("orders by recent when sort is missing or is not one the view offers", () => {
    expect(parse("").sort).toBe("recent");
    expect(parse("sort=bogus").sort).toBe("recent");
    // Core has this order, the view does not offer it yet.
    expect(parse("sort=priority").sort).toBe("recent");
  });
});

describe("serializeFilters", () => {
  it("writes nothing for the defaults", () => {
    expect(serializeFilters(DEFAULTS).toString()).toBe("");
    expect(serializeFilters({ hitsOnly: false, sort: "recent" }).has("sort")).toBe(false);
    expect(serializeFilters({ hitsOnly: false, sort: "recent" }).has("hits_only")).toBe(false);
  });

  it("writes what is not the default", () => {
    const params = serializeFilters({
      market: "us",
      state: "unreviewed",
      hitsOnly: true,
      sort: "hits",
    });

    expect(params.toString()).toBe("market=us&state=unreviewed&hits_only=true&sort=hits");
  });

  it("keeps the parameters that are not filters and replaces the ones that are", () => {
    const base = new URLSearchParams("tab=radar&market=cn&sort=hits&format=short");

    const params = serializeFilters({ market: "mx", hitsOnly: false, sort: "recent" }, base);

    expect(params.get("tab")).toBe("radar");
    expect(params.get("market")).toBe("mx");
    // Cleared filters and the default order leave the URL.
    expect(params.has("sort")).toBe(false);
    expect(params.has("format")).toBe(false);
    expect(base.toString()).toBe("tab=radar&market=cn&sort=hits&format=short");
  });

  it("gives back what it wrote", () => {
    const filters: RadarFilters = {
      market: "cn",
      platform: "google_trends",
      account: "Café & Co. / Example",
      format: "trend",
      state: "discarded",
      since: "2026-12-01T00:00:00+05:30",
      hitsOnly: true,
      sort: "hits",
    };

    const search = serializeFilters(filters).toString();

    expect(parse(search)).toEqual(filters);
  });
});
