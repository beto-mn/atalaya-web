import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { useRadarFilters } from "./useRadarFilters";

describe("useRadarFilters", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("starts in Nuevos, the last 7 days and the priority order when the URL has none", () => {
    const { result } = renderHook(() => useRadarFilters());

    expect(result.current[0]).toEqual({
      section: "new",
      datePreset: "7d",
      hitsOnly: false,
      sort: "priority",
    });
  });

  it("reads the filters from the URL", () => {
    window.history.replaceState(
      null,
      "",
      "/?seccion=todos&market=us&fecha=todo&sort=hits&hits_only=true",
    );

    const { result } = renderHook(() => useRadarFilters());

    expect(result.current[0]).toEqual({
      section: "all",
      market: "us",
      datePreset: "all",
      hitsOnly: true,
      sort: "hits",
    });
  });

  it("writes the filters to the URL without adding a history entry", () => {
    window.history.replaceState(null, "", "/radar?tab=new#top");
    const entries = window.history.length;
    const { result } = renderHook(() => useRadarFilters());

    act(() => {
      result.current[1]({
        section: "ideas",
        platform: "youtube",
        datePreset: "30d",
        hitsOnly: false,
        sort: "hits",
      });
    });

    expect(window.location.search).toBe(
      "?tab=new&seccion=ideas&platform=youtube&fecha=30d&sort=hits",
    );
    expect(window.location.pathname).toBe("/radar");
    expect(window.location.hash).toBe("#top");
    expect(window.history.length).toBe(entries);
    expect(result.current[0]).toEqual({
      section: "ideas",
      platform: "youtube",
      datePreset: "30d",
      hitsOnly: false,
      sort: "hits",
    });
  });

  it("leaves the filters out of the URL when they go back to the defaults", () => {
    window.history.replaceState(null, "", "/?market=mx&sort=hits&seccion=ideas&fecha=todo");
    const { result } = renderHook(() => useRadarFilters());

    act(() => {
      result.current[1]({ section: "new", datePreset: "7d", hitsOnly: false, sort: "priority" });
    });

    expect(window.location.search).toBe("");
    expect(result.current[0]).toEqual({
      section: "new",
      datePreset: "7d",
      hitsOnly: false,
      sort: "priority",
    });
  });

  it("updates every component that reads the filters", () => {
    const first = renderHook(() => useRadarFilters());
    const second = renderHook(() => useRadarFilters());

    act(() => {
      first.result.current[1]({
        section: "new",
        market: "cn",
        datePreset: "7d",
        hitsOnly: false,
        sort: "priority",
      });
    });

    expect(second.result.current[0].market).toBe("cn");
  });

  it("follows the URL when the user goes back or forward", () => {
    const { result } = renderHook(() => useRadarFilters());

    act(() => {
      window.history.replaceState(null, "", "/?format=short&seccion=descartados");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(result.current[0]).toEqual({
      section: "discarded",
      format: "short",
      datePreset: "7d",
      hitsOnly: false,
      sort: "recent",
    });
  });
});
