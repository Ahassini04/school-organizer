import { TZDate } from "@date-fns/tz";
import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import type { ISODate, ISOInstant } from "@/lib/types";

/** Everything academic here happens on UofT time, wherever the laptop is. */
export const TZ = "America/Toronto";

export function nowInToronto(): Date {
  return new TZDate(new Date(), TZ);
}

/** `YYYY-MM-DD` for a date, read in Toronto's calendar. */
export function toISODate(d: Date): ISODate {
  return format(new TZDate(d, TZ), "yyyy-MM-dd");
}

/** Midday anchor, so a whole-day value can never drift across a DST edge. */
export function fromISODate(s: ISODate): Date {
  return new TZDate(`${s}T12:00:00`, TZ);
}

export function atTime(date: ISODate, time: string): Date {
  return new TZDate(`${date}T${time}:00`, TZ);
}

export function toInstant(d: Date): ISOInstant {
  return d.toISOString();
}

export function dayOfWeek(date: ISODate): number {
  return fromISODate(date).getDay();
}

export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const start = fromISODate(from);
  const days = differenceInCalendarDays(fromISODate(to), start);
  return Array.from({ length: Math.max(days + 1, 0) }, (_, i) =>
    toISODate(addDays(start, i)),
  );
}

export function weekBounds(anchor: ISODate): { start: ISODate; end: ISODate } {
  const d = fromISODate(anchor);
  return {
    start: toISODate(startOfWeek(d, { weekStartsOn: 1 })),
    end: toISODate(endOfWeek(d, { weekStartsOn: 1 })),
  };
}

export function isWithin(date: ISODate, start: ISODate, end: ISODate): boolean {
  return date >= start && date <= end;
}

export function daysUntil(target: ISODate, from: ISODate): number {
  return differenceInCalendarDays(fromISODate(target), fromISODate(from));
}

export const fmt = {
  dayNum: (d: ISODate) => format(fromISODate(d), "d"),
  dayShort: (d: ISODate) => format(fromISODate(d), "EEE"),
  dayLetter: (d: ISODate) => format(fromISODate(d), "EEEEE"),
  monthShort: (d: ISODate) => format(fromISODate(d), "MMM"),
  monthYear: (d: ISODate) => format(fromISODate(d), "MMMM yyyy"),
  full: (d: ISODate) => format(fromISODate(d), "EEE d MMM"),
  /** No weekday — for a pair of dates that has to fit on one card line. */
  dayMonth: (d: ISODate) => format(fromISODate(d), "d MMM"),
  longDate: (d: ISODate) => format(fromISODate(d), "EEEE d MMMM yyyy"),
  time: (iso: ISOInstant) => format(new TZDate(parseISO(iso), TZ), "HH:mm"),
  timeOfDay: (t: string) => t,
};

/** Shift a whole-day value by n days, staying on Toronto's calendar. */
export function addDaysISO(date: ISODate, n: number): ISODate {
  return toISODate(addDays(fromISODate(date), n));
}

/** Shift by whole months, clamping to the end of a shorter month. */
export function addMonthsISO(date: ISODate, n: number): ISODate {
  return toISODate(addMonths(fromISODate(date), n));
}

export function monthBounds(anchor: ISODate): { start: ISODate; end: ISODate } {
  const d = fromISODate(anchor);
  return { start: toISODate(startOfMonth(d)), end: toISODate(endOfMonth(d)) };
}
