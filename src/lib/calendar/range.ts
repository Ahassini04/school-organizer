import type { ISODate } from "@/lib/types";
import { addDaysISO, addMonthsISO, monthBounds, weekBounds } from "./time";

export type CalendarView = "week" | "month";

/**
 * The span a calendar shows for a view anchored on a given day.
 *
 * A month view is padded out to whole Monday-aligned weeks, so the grid is
 * always a clean 7 columns with no ragged first row. The anchor is a real
 * date rather than an offset from today, so the header can name the month it
 * is showing — "October 2026" — instead of a date range that happens to
 * straddle two of them.
 */
export function calendarRange(
  view: CalendarView,
  anchor: ISODate,
): { start: ISODate; end: ISODate } {
  if (view === "week") return weekBounds(anchor);
  const month = monthBounds(anchor);
  return {
    start: weekBounds(month.start).start,
    end: weekBounds(month.end).end,
  };
}

/**
 * Step the anchor by whole weeks or whole months.
 *
 * A month step normalises to the first of the month before adding, which is
 * what keeps 31 January from landing in March: month arithmetic on a 31st
 * clamps to the shorter month, and repeating that from the clamped value
 * drifts. From the 1st there is nothing to clamp.
 */
export function shiftAnchor(view: CalendarView, anchor: ISODate, by: number): ISODate {
  if (view === "week") return addDaysISO(anchor, by * 7);
  return addMonthsISO(monthBounds(anchor).start, by);
}

/** `YYYY-MM` — which month a grid should treat as the one in focus. */
export function monthKey(anchor: ISODate): string {
  return anchor.slice(0, 7);
}

/**
 * The first of every month the term touches, so the calendar can offer
 * "Sep Oct Nov Dec" as direct jumps rather than making you click an arrow
 * four times.
 */
export function monthsInRange(start: ISODate, end: ISODate): ISODate[] {
  const out: ISODate[] = [];
  let m = monthBounds(start).start;
  const last = monthBounds(end).start;
  while (m <= last) {
    out.push(m);
    m = addMonthsISO(m, 1);
  }
  return out;
}
