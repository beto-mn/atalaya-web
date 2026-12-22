import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { useRadarFilters } from "./useRadarFilters";

describe("useRadarFilters", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("starts in the recent order with no filters when the URL has none", () => {
    const { result } = renderHook(() => useRadarFilters());

    expect(result.current[0]).toEqual({ hitsOnly: false, sort: "recent" });
  });

  it("reads the filters from the URL", () => {
    window.history.replaceState(null, "", "/?market=us&sort=hits&hits_only=true");

    const { result } = renderHook(() => useRadarFilters());

    expect(result.current[0]).toEqual({ market: "us", hitsOnly: true, sort: "hits" });
  });

  it("writes the filters to the URL without adding a history entry", () => {
    window.history.replaceState(null, "", "/radar?tab=new#top");
    const entries = window.history.length;
    const { result } = renderHook(() => useRadarFilters());

    act(() => {
      result.current[1]({ platform: "youtube", state: "idea", hitsOnly: false, sort: "hits" });
    });

    expect(window.location.search).toBe("?tab=new&platform=youtube&state=idea&sort=hits");
    expect(window.location.pathname).toBe("/radar");
    expect(window.location.hash).toBe("#top");
    expect(window.history.length).toBe(entries);
    expect(result.current[0]).toEqual({
      platform: "youtube",
      state: "idea",
      hitsOnly: false,
      sort: "hits",
    });
  });

  it("leaves the filters out of the URL when they go back to the defaults", () => {
    window.history.replaceState(null, "", "/?market=mx&sort=hits");
    const { result } = renderHook(() => useRadarFilters());

    act(() => {
      result.current[1]({ hitsOnly: false, sort: "recent" });
    });

    expect(window.location.search).toBe("");
    expect(result.current[0]).toEqual({ hitsOnly: false, sort: "recent" });
  });

  it("updates every component that reads the filters", () => {
    const first = renderHook(() => useRadarFilters());
    const second = renderHook(() => useRadarFilters());

    act(() => {
      first.result.current[1]({ market: "cn", hitsOnly: false, sort: "recent" });
    });

    expect(second.result.current[0].market).toBe("cn");
  });

  it("follows the URL when the user goes back or forward", () => {
    const { result } = renderHook(() => useRadarFilters());

    act(() => {
      window.history.replaceState(null, "", "/?format=short&state=discarded");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(result.current[0]).toEqual({
      format: "short",
      state: "discarded",
      hitsOnly: false,
      sort: "recent",
    });
  });
});
