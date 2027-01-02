import { describe, expect, it } from "vitest";

import {
  activeFilters,
  clearFilters,
  defaultSortOf,
  hasActiveFilters,
  hasRadarParams,
  parseFilters,
  queryOf,
  requestOf,
  serializeFilters,
  serializeRequest,
  sinceOf,
  sortsOf,
  withSection,
  type RadarFilters,
} from "./filters";

const DEFAULTS: RadarFilters = {
  section: "new",
  datePreset: "7d",
  hitsOnly: false,
  sort: "priority",
};
// A fixed instant, so the dates the tests expect do not depend on the machine's clock.
const NOW = new Date("2026-12-22T15:30:00.000Z");

function parse(search: string) {
  return parseFilters(new URLSearchParams(search));
}

describe("parseFilters", () => {
  it("opens in Nuevos, the last 7 days and the priority order when the URL has no parameters", () => {
    expect(parse("")).toEqual(DEFAULTS);
  });

  it("reads every filter, the section, the date and the order", () => {
    const search =
      "seccion=ideas&market=mx&platform=youtube&account=Example+Channel&format=short" +
      "&fecha=30d&hits_only=true&sort=hits";

    expect(parse(search)).toEqual({
      section: "ideas",
      market: "mx",
      platform: "youtube",
      account: "Example Channel",
      format: "short",
      datePreset: "30d",
      hitsOnly: true,
      sort: "hits",
    });
  });

  it.each([
    ["ideas", "ideas"],
    ["descartados", "discarded"],
    ["todos", "all"],
    ["fuentes", "sources"],
  ] as const)("reads seccion=%s as the %s section", (value, section) => {
    expect(parse(`seccion=${value}`).section).toBe(section);
  });

  it.each([
    ["24h", "24h"],
    ["30d", "30d"],
    ["todo", "all"],
  ] as const)("reads fecha=%s as the %s preset", (value, preset) => {
    expect(parse(`fecha=${value}`).datePreset).toBe(preset);
  });

  it("ignores a section or a date that is not one the view has", () => {
    // `nuevos` and `7d` are the defaults: they are not written, so they are not read either.
    expect(parse("seccion=nuevos&fecha=7d")).toEqual(DEFAULTS);
    expect(parse("seccion=unreviewed&fecha=1y")).toEqual(DEFAULTS);
    expect(parse("seccion=&fecha=")).toEqual(DEFAULTS);
    expect(parse("seccion=IDEAS&fecha=Todo")).toEqual(DEFAULTS);
  });

  it("does not read a since or a state from the URL", () => {
    expect(parse("since=2026-12-01T00%3A00%3A00Z&state=idea")).toEqual(DEFAULTS);
  });

  it("ignores a market, platform or format that is not in core's lists", () => {
    expect(parse("market=br&platform=myspace&format=reel")).toEqual(DEFAULTS);
    expect(parse("market=&platform=&format=")).toEqual(DEFAULTS);
  });

  it("ignores an empty account", () => {
    expect(parse("account=")).toEqual(DEFAULTS);
  });

  it("reads hits_only as on only when it is true", () => {
    expect(parse("hits_only=true").hitsOnly).toBe(true);
    expect(parse("hits_only=false").hitsOnly).toBe(false);
    expect(parse("hits_only=1").hitsOnly).toBe(false);
    expect(parse("hits_only=yes").hitsOnly).toBe(false);
  });

  it("orders Nuevos by priority when sort is missing or is not one the view offers", () => {
    expect(parse("").sort).toBe("priority");
    expect(parse("sort=bogus").sort).toBe("priority");
    expect(parse("sort=").sort).toBe("priority");
  });

  it("reads the order Nuevos offers", () => {
    expect(parse("sort=priority").sort).toBe("priority");
    expect(parse("sort=recent").sort).toBe("recent");
    expect(parse("sort=hits").sort).toBe("hits");
  });

  it.each(["ideas", "descartados", "todos", "fuentes"])(
    "orders %s by recent when sort is missing, and does not offer priority there",
    (section) => {
      expect(parse(`seccion=${section}`).sort).toBe("recent");
      expect(parse(`seccion=${section}&sort=priority`).sort).toBe("recent");
      expect(parse(`seccion=${section}&sort=hits`).sort).toBe("hits");
    },
  );
});

describe("hasRadarParams", () => {
  it.each(["seccion", "fecha", "market", "platform", "account", "format", "hits_only", "sort"])(
    "is true when the URL has %s, whatever its value",
    (name) => {
      expect(hasRadarParams(new URLSearchParams(`${name}=`))).toBe(true);
      expect(hasRadarParams(new URLSearchParams(`${name}=not-a-value`))).toBe(true);
    },
  );

  it("is false for a URL with no parameters or with parameters that are not the view's", () => {
    expect(hasRadarParams(new URLSearchParams())).toBe(false);
    expect(hasRadarParams(new URLSearchParams("utm_source=newsletter&cursor=abc"))).toBe(false);
  });
});

describe("serializeFilters", () => {
  it("writes nothing for the defaults", () => {
    expect(serializeFilters(DEFAULTS).toString()).toBe("");
  });

  it("writes the order only when it is not the default of the section", () => {
    expect(serializeFilters({ ...DEFAULTS, sort: "recent" }).toString()).toBe("sort=recent");
    expect(serializeFilters({ ...DEFAULTS, sort: "hits" }).toString()).toBe("sort=hits");
    expect(serializeFilters({ ...DEFAULTS, section: "ideas", sort: "recent" }).toString()).toBe(
      "seccion=ideas",
    );
    expect(serializeFilters({ ...DEFAULTS, section: "all", sort: "hits" }).toString()).toBe(
      "seccion=todos&sort=hits",
    );
  });

  it("writes what is not the default", () => {
    const params = serializeFilters({
      section: "discarded",
      market: "us",
      datePreset: "all",
      hitsOnly: true,
      sort: "hits",
    });

    expect(params.toString()).toBe(
      "seccion=descartados&market=us&fecha=todo&hits_only=true&sort=hits",
    );
  });

  it("keeps the parameters that are not filters and replaces the ones that are", () => {
    const base = new URLSearchParams("tab=radar&market=cn&sort=hits&format=short&seccion=ideas");

    const params = serializeFilters({ ...DEFAULTS, market: "mx" }, base);

    expect(params.get("tab")).toBe("radar");
    expect(params.get("market")).toBe("mx");
    // Cleared filters, the default order, section and date leave the URL.
    expect(params.has("sort")).toBe(false);
    expect(params.has("format")).toBe(false);
    expect(params.has("seccion")).toBe(false);
    expect(base.toString()).toBe("tab=radar&market=cn&sort=hits&format=short&seccion=ideas");
  });

  it("gives back what it wrote", () => {
    const filters: RadarFilters = {
      section: "sources",
      market: "cn",
      platform: "google_trends",
      account: "Café & Co. / Example",
      format: "trend",
      datePreset: "24h",
      hitsOnly: true,
      sort: "hits",
    };

    const search = serializeFilters(filters).toString();

    expect(parse(search)).toEqual(filters);
  });

  it.each(["priority", "recent", "hits"] as const)("gives back the %s order of Nuevos", (sort) => {
    const filters: RadarFilters = { ...DEFAULTS, sort };

    expect(parse(serializeFilters(filters).toString())).toEqual(filters);
  });
});

describe("clearFilters", () => {
  it("goes back to the defaults and keeps the section and the order", () => {
    const filters: RadarFilters = {
      section: "ideas",
      market: "mx",
      platform: "x",
      account: "Example Channel",
      format: "post",
      datePreset: "all",
      hitsOnly: true,
      sort: "hits",
    };

    expect(clearFilters(filters)).toEqual({
      section: "ideas",
      datePreset: "7d",
      hitsOnly: false,
      sort: "hits",
    });
  });
});

describe("defaultSortOf and sortsOf", () => {
  it("opens Nuevos by priority and every other section by recent", () => {
    expect(defaultSortOf("new")).toBe("priority");
    for (const section of ["ideas", "discarded", "all", "sources"] as const) {
      expect(defaultSortOf(section)).toBe("recent");
    }
  });

  it("offers Puntaje only in Nuevos, first", () => {
    expect(sortsOf("new")).toEqual(["priority", "recent", "hits"]);
    for (const section of ["ideas", "discarded", "all", "sources"] as const) {
      expect(sortsOf(section)).toEqual(["recent", "hits"]);
    }
  });
});

describe("withSection", () => {
  it("opens Nuevos by priority when the order was not picked", () => {
    const ideas: RadarFilters = { ...DEFAULTS, section: "ideas", sort: "recent" };

    expect(withSection(ideas, "new").sort).toBe("priority");
  });

  it("falls to recent when it leaves Nuevos by priority", () => {
    expect(withSection(DEFAULTS, "ideas")).toEqual({
      ...DEFAULTS,
      section: "ideas",
      sort: "recent",
    });
    expect(withSection(DEFAULTS, "sources").sort).toBe("recent");
  });

  it("keeps an order that was picked when the new section offers it", () => {
    const hits: RadarFilters = { ...DEFAULTS, section: "ideas", sort: "hits" };

    expect(withSection(hits, "new").sort).toBe("hits");
    expect(withSection(hits, "all").sort).toBe("hits");
    expect(withSection({ ...DEFAULTS, sort: "recent" }, "ideas").sort).toBe("recent");
  });

  it("changes only the section and the order", () => {
    const filters: RadarFilters = { ...DEFAULTS, market: "mx", hitsOnly: true, datePreset: "30d" };

    expect(withSection(filters, "all")).toEqual({ ...filters, section: "all", sort: "recent" });
  });
});

describe("hasActiveFilters", () => {
  it("is off for the defaults, whatever the section and the order", () => {
    expect(hasActiveFilters(DEFAULTS)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULTS, section: "all", sort: "hits" })).toBe(false);
  });

  it.each([
    ["a market", { market: "us" }],
    ["a platform", { platform: "web" }],
    ["an account", { account: "Example Channel" }],
    ["a format", { format: "short" }],
    ["a date that is not the default", { datePreset: "30d" }],
    ["hits only", { hitsOnly: true }],
  ] as const)("is on with %s", (_name, change) => {
    expect(hasActiveFilters({ ...DEFAULTS, ...change })).toBe(true);
  });
});

describe("activeFilters", () => {
  it("lists none for the defaults, and does not count the default date", () => {
    expect(activeFilters(DEFAULTS)).toEqual([]);
    expect(activeFilters({ ...DEFAULTS, datePreset: "7d" })).toEqual([]);
  });

  it("lists the filters that are on, in the order of the filter sheet", () => {
    const filters: RadarFilters = {
      ...DEFAULTS,
      hitsOnly: true,
      account: "Example Channel",
      datePreset: "all",
      format: "short",
      platform: "web",
      market: "us",
    };

    expect(activeFilters(filters)).toEqual([
      "market",
      "platform",
      "format",
      "date",
      "account",
      "hitsOnly",
    ]);
  });
});

describe("queryOf", () => {
  it("asks for the state of the section under the filters of the view", () => {
    const filters: RadarFilters = { ...DEFAULTS, market: "mx", hitsOnly: true, section: "ideas" };

    expect(queryOf(filters, "new")).toEqual({
      market: "mx",
      datePreset: "7d",
      hitsOnly: true,
      sort: "priority",
      state: "unreviewed",
    });
    expect(queryOf(filters, "ideas").state).toBe("idea");
    expect(queryOf(filters, "discarded").state).toBe("discarded");
    expect(queryOf(filters, "all").state).toBeUndefined();
  });

  it("takes the order of the view unless another one is given", () => {
    const filters: RadarFilters = { ...DEFAULTS, sort: "hits" };

    expect(queryOf(filters, "new").sort).toBe("hits");
    expect(queryOf(filters, "new", "priority").sort).toBe("priority");
  });
});

describe("sinceOf", () => {
  it.each([
    ["24h", "2026-12-21T15:30:00.000Z"],
    ["7d", "2026-12-15T15:30:00.000Z"],
    ["30d", "2026-11-22T15:30:00.000Z"],
  ] as const)("looks back from the clock for the %s preset", (preset, since) => {
    expect(sinceOf(preset, NOW)).toBe(since);
  });

  it("sends no since for all", () => {
    expect(sinceOf("all", NOW)).toBeUndefined();
  });

  it("follows the clock it is given", () => {
    const later = new Date(NOW.getTime() + 60 * 60 * 1000);

    expect(sinceOf("24h", later)).toBe("2026-12-21T16:30:00.000Z");
  });
});

describe("requestOf and serializeRequest", () => {
  it("name every filter as core's query string does", () => {
    const request = requestOf(
      {
        market: "mx",
        platform: "youtube",
        account: "Example Channel",
        format: "short",
        state: "idea",
        datePreset: "7d",
        hitsOnly: true,
        sort: "hits",
      },
      NOW,
    );

    expect(serializeRequest(request).toString()).toBe(
      "market=mx&platform=youtube&account=Example+Channel&format=short&state=idea" +
        "&since=2026-12-15T15%3A30%3A00.000Z&hits_only=true&sort=hits",
    );
  });

  it("leaves out what has its default: no state, no since for all, hits_only off, recent", () => {
    const request = requestOf({ datePreset: "all", hitsOnly: false, sort: "recent" }, NOW);

    expect(serializeRequest(request).toString()).toBe("");
  });

  it("sends the priority order, which is not core's default", () => {
    const request = requestOf({ datePreset: "all", hitsOnly: false, sort: "priority" }, NOW);

    expect(serializeRequest(request).toString()).toBe("sort=priority");
  });
});
