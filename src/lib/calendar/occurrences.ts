import type {
  AcademicEvent,
  Course,
  CourseMeeting,
  ISODate,
} from "@/lib/types";
import { dayOfWeek, eachDay, isWithin, weekBounds, toISODate, fromISODate } from "./time";

export interface MeetingOccurrence {
  id: string;
  meeting: CourseMeeting;
  course: Course;
  date: ISODate;
  startTime: string;
  endTime: string;
}

/** Days on which classes do not run: holidays, reading week, closures. */
export function cancelledDays(events: AcademicEvent[]): Set<ISODate> {
  const out = new Set<ISODate>();
  for (const e of events) {
    if (!e.cancelsClasses) continue;
    for (const d of eachDay(e.startDate, e.endDate)) out.add(d);
  }
  return out;
}

/**
 * Expand recurring class meetings across a date range.
 *
 * The rule that matters: a lecture must NOT generate during reading week,
 * on a statutory holiday, or after the last day of classes. Getting this
 * wrong is the difference between a calendar you trust and one you don't,
 * so it is unit-tested.
 */
export function expandMeetings(opts: {
  meetings: CourseMeeting[];
  courses: Course[];
  events: AcademicEvent[];
  from: ISODate;
  to: ISODate;
  termStart: ISODate;
  termEnd: ISODate;
}): MeetingOccurrence[] {
  const { meetings, courses, events, from, to, termStart, termEnd } = opts;
  const skip = cancelledDays(events);
  const byCourse = new Map(courses.map((c) => [c.id, c]));
  const out: MeetingOccurrence[] = [];

  for (const date of eachDay(from, to)) {
    if (!isWithin(date, termStart, termEnd)) continue;
    if (skip.has(date)) continue;
    const dow = dayOfWeek(date);
    for (const meeting of meetings) {
      if (meeting.dayOfWeek !== dow) continue;
      const course = byCourse.get(meeting.courseId);
      if (!course) continue;
      out.push({
        id: `${meeting.id}:${date}`,
        meeting,
        course,
        date,
        startTime: meeting.startTime,
        endTime: meeting.endTime,
      });
    }
  }
  return out.sort((a, b) =>
    a.date === b.date
      ? a.startTime.localeCompare(b.startTime)
      : a.date.localeCompare(b.date),
  );
}

/** Teaching weeks, numbered, with reading week excluded rather than renumbered. */
export function teachingWeeks(
  termStart: ISODate,
  termEnd: ISODate,
  events: AcademicEvent[],
): { weekNumber: number; start: ISODate; end: ISODate; isBreak: boolean }[] {
  const skip = cancelledDays(events);
  const weeks: { weekNumber: number; start: ISODate; end: ISODate; isBreak: boolean }[] =
    [];
  // Weeks are Monday-aligned, not aligned to the first day of term -- otherwise
  // a Mon-Fri reading week straddles two chunks and never reads as a break.
  let cursor = weekBounds(termStart).start;
  const lastWeekStart = weekBounds(termEnd).start;
  let n = 0;
  while (cursor <= lastWeekStart) {
    const { start, end } = weekBounds(cursor);
    const weekdays = eachDay(start, end).filter((d) => {
      const dow = dayOfWeek(d);
      return dow >= 1 && dow <= 5 && d >= termStart && d <= termEnd;
    });
    const isBreak = weekdays.length > 0 && weekdays.every((d) => skip.has(d));
    const teaching = weekdays.length > 0 && !isBreak;
    if (teaching) n += 1;
    weeks.push({ weekNumber: teaching ? n : 0, start, end, isBreak });
    cursor = eachDay(end, end).length ? addDaysISO(end, 1) : end;
  }
  return weeks;
}

function addDaysISO(date: ISODate, n: number): ISODate {
  const d = fromISODate(date);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}
