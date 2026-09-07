import type { Course, FocusSession, ISODate, Task } from "@/lib/types";
import { fmt, toISODate } from "@/lib/calendar/time";

export interface Week {
  weekNumber: number;
  start: ISODate;
  end: ISODate;
  isBreak: boolean;
}

export interface WeekLoad {
  /**
   * "W1" for a teaching week; a date for a week with no classes. Labelling
   * every non-teaching week "RW" put three identical ticks on the axis —
   * reading week and the December closures are not the same thing.
   */
  label: string;
  start: ISODate;
  isBreak: boolean;
  /** Estimated hours due that week, keyed by course id. */
  byCourse: Record<string, number>;
  total: number;
  /** Hours actually logged against sessions that week. */
  logged: number;
}

const HOURS = (minutes: number) => Math.round((minutes / 60) * 10) / 10;

/**
 * Estimated hours landing in each week of term, split by course.
 *
 * A task counts in the week it is *due*, not the week it is worked on:
 * the question this answers is "what is about to land on me", which is what
 * makes an oversubscribed week visible before you're inside it.
 */
export function workloadByWeek(
  weeks: Week[],
  tasks: Task[],
  sessions: FocusSession[] = [],
): WeekLoad[] {
  const rows: WeekLoad[] = weeks.map((w) => ({
    label: w.weekNumber
      ? `W${w.weekNumber}`
      : `${fmt.dayNum(w.start)} ${fmt.monthShort(w.start)}`,
    start: w.start,
    isBreak: w.isBreak,
    byCourse: {},
    total: 0,
    logged: 0,
  }));

  const find = (date: ISODate) =>
    rows.find((_, i) => date >= weeks[i].start && date <= weeks[i].end);

  for (const t of tasks) {
    if (!t.dueAt || !t.estimatedMinutes) continue;
    const row = find(toISODate(new Date(t.dueAt)));
    if (!row) continue;
    const key = t.courseId ?? "none";
    const h = HOURS(t.estimatedMinutes);
    row.byCourse[key] = Math.round(((row.byCourse[key] ?? 0) + h) * 10) / 10;
    row.total = Math.round((row.total + h) * 10) / 10;
  }

  for (const f of sessions) {
    const row = find(toISODate(new Date(f.startedAt)));
    if (!row) continue;
    row.logged = Math.round((row.logged + f.durationSeconds / 3600) * 10) / 10;
  }

  return rows;
}

/** Completed share of a course's tasks, by count. Charts read better than raw counts. */
export function completionByCourse(
  courses: Course[],
  tasks: Task[],
): { course: Course; done: number; total: number; pct: number }[] {
  return courses.map((course) => {
    const mine = tasks.filter((t) => t.courseId === course.id);
    const done = mine.filter((t) => t.status === "done").length;
    return {
      course,
      done,
      total: mine.length,
      pct: mine.length ? Math.round((done / mine.length) * 100) : 0,
    };
  });
}

/** Estimate accuracy: are you consistently under-budgeting your work? */
export function estimateAccuracy(tasks: Task[]): {
  estimated: number;
  actual: number;
  ratio: number | null;
} {
  const done = tasks.filter(
    (t) => t.status === "done" && t.estimatedMinutes && t.actualMinutes,
  );
  const estimated = done.reduce((n, t) => n + (t.estimatedMinutes ?? 0), 0);
  const actual = done.reduce((n, t) => n + t.actualMinutes, 0);
  return {
    estimated,
    actual,
    ratio: estimated ? Math.round((actual / estimated) * 100) / 100 : null,
  };
}
