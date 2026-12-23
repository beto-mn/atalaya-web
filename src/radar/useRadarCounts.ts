import { systemClock, type Clock } from "./clock";
import { defaultSortOf, queryOf, type ListSection, type RadarFilters } from "./filters";
import { useRadarItems } from "./useRadarItems";

// The count of a section: its total, or why there is none yet.
export type Count = number | "pending" | "failed";
export type RadarCounts = Record<ListSection, Count>;

function countOf({ data, isError }: { data?: { total: number }; isError: boolean }): Count {
  if (data !== undefined) {
    return data.total;
  }
  return isError ? "failed" : "pending";
}

// The number of items of every list section under the filters of the view: the `total` of one
// request per section. The list of the active section asks for the same query and shares its
// result (the order does not change a total, so the counts always use the default of the section).
export function useRadarCounts(filters: RadarFilters, clock: Clock = systemClock): RadarCounts {
  const countQuery = (section: ListSection) => queryOf(filters, section, defaultSortOf(section));
  return {
    new: countOf(useRadarItems(countQuery("new"), clock)),
    ideas: countOf(useRadarItems(countQuery("ideas"), clock)),
    discarded: countOf(useRadarItems(countQuery("discarded"), clock)),
    all: countOf(useRadarItems(countQuery("all"), clock)),
  };
}
