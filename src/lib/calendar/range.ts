import type { ISODate } from "@/lib/types";
import { addDaysISO, addMonthsISO, monthBounds, weekBounds } from "./time";

export type CalendarView = "week" | "month";

/**
 * The span a calendar shows for a given view and offset from today.
 *
 * A month view is padded out to whole Monday-aligned weeks, so the grid is
 * always a clean 7 columns with no ragged first row.
 */
export function calendarRange(
  view: CalendarView,
  offset: number,
  today: ISODate,
): { start: ISODate; end: ISODate } {
  if (view === "week") {
    return weekBounds(addDaysISO(weekBounds(today).start, offset * 7));
  }
  const month = monthBounds(addMonthsISO(today, offset));
  return {
    start: weekBounds(month.start).start,
    end: weekBounds(month.end).end,
  };
}
