"use client";

import { useMemo } from "react";
import { useCollection } from "./use-data";
import { expandMeetings, cancelledDays, teachingWeeks } from "@/lib/calendar/occurrences";
import {
  addDaysISO,
  daysUntil,
  nowInToronto,
  toISODate,
  weekBounds,
} from "@/lib/calendar/time";
import { useActiveSemester } from "@/lib/active-semester";
import { FALL_2026_SEMESTER } from "@/lib/seed/uoft-fall-2026";
import type { Course, Semester, Task } from "@/lib/types";

/** Newest first — the term you are most likely to want is the latest one. */
export function sortSemesters(rows: Semester[]): Semester[] {
  const order = { fall: 2, summer: 1, winter: 0 } as const;
  return [...rows].sort(
    (a, b) =>
      b.year - a.year || order[b.term] - order[a.term] || a.name.localeCompare(b.name),
  );
}

/**
 * Resolve the semester the app is scoped to: the explicit choice if it still
 * exists, else the row flagged active, else the newest. Never undefined — the
 * seed constant is the last resort so a first paint has term dates to work with.
 */
export function resolveSemester(rows: Semester[], chosen?: string): Semester {
  if (rows.length === 0) return FALL_2026_SEMESTER;
  const sorted = sortSemesters(rows);
  const picked = chosen ? sorted.find((r) => r.id === chosen) : undefined;
  return picked ?? sorted.find((r) => r.isActive) ?? sorted[0];
}

export function useSemester() {
  const semesters = useCollection("semesters");
  const chosen = useActiveSemester((z) => z.id);
  const courses = useCollection("courses");
  const tasks = useCollection("tasks");
  const events = useCollection("academicEvents");
  const meetings = useCollection("courseMeetings");
  const assessments = useCollection("assessments");
  const labels = useCollection("labels");
  const resources = useCollection("resources");
  const focusSessions = useCollection("focusSessions");

  const today = toISODate(nowInToronto());
  const semesterList = useMemo(
    () => sortSemesters(semesters.data ?? []),
    [semesters.data],
  );
  const semester = useMemo(
    () => resolveSemester(semesterList, chosen),
    [semesterList, chosen],
  );

  return useMemo(() => {
    // Everything below is scoped to the active semester. Rows carry a
    // semesterId; meetings and resources hang off a course, so they are
    // scoped by which courses survived the filter.
    const courseList = (courses.data ?? []).filter((c) => c.semesterId === semester.id);
    const courseIds = new Set(courseList.map((c) => c.id));
    const taskList = (tasks.data ?? []).filter((t) => t.semesterId === semester.id);
    const eventList = (events.data ?? []).filter((e) => e.semesterId === semester.id);
    const meetingList = (meetings.data ?? []).filter((m) => courseIds.has(m.courseId));
    const byId = new Map(courseList.map((c) => [c.id, c]));

    const weeks = teachingWeeks(semester.startDate, semester.endDate, eventList);
    const currentWeek = weeks.find((w) => today >= w.start && today <= w.end);
    const teachingTotal = weeks.filter((w) => w.weekNumber > 0).length;

    const { start: weekStart, end: weekEnd } = weekBounds(today);
    const thisWeek = expandMeetings({
      meetings: meetingList,
      courses: courseList,
      events: eventList,
      from: weekStart,
      to: weekEnd,
      termStart: semester.startDate,
      termEnd: semester.endDate,
    });

    // A fortnight ahead, so a view can fall back to the next teaching day when
    // today has no classes (a holiday, a weekend, or the week before term).
    const next14 = expandMeetings({
      meetings: meetingList,
      courses: courseList,
      events: eventList,
      from: today,
      to: addDaysISO(today, 14),
      termStart: semester.startDate,
      termEnd: semester.endDate,
    });

    const open = taskList.filter((t) => t.status !== "done");
    const dated = open.filter((t) => t.dueAt);
    const upcoming = [...dated].sort((a, b) => a.dueAt!.localeCompare(b.dueAt!));
    const dueThisWeek = upcoming.filter((t) => {
      const d = toISODate(new Date(t.dueAt!));
      return d >= weekStart && d <= weekEnd;
    });
    const atRisk = upcoming.filter((t) => {
      const d = daysUntil(toISODate(new Date(t.dueAt!)), today);
      return d <= 3 && (t.status === "todo" || t.status === "backlog");
    });

    const loggedMinutes = taskList.reduce((n, t) => n + (t.actualMinutes || 0), 0);

    return {
      loading:
        courses.isLoading || tasks.isLoading || events.isLoading || meetings.isLoading,
      semester,
      semesters: semesterList,
      today,
      courses: courseList,
      courseById: byId,
      tasks: taskList,
      events: eventList,
      meetings: meetingList,
      assessments: (assessments.data ?? []).filter((a) => courseIds.has(a.courseId)),
      labels: (labels.data ?? []).filter((l) => l.semesterId === semester.id),
      resources: (resources.data ?? []).filter((r) => courseIds.has(r.courseId)),
      focusSessions: focusSessions.data ?? [],
      closedDays: cancelledDays(eventList),
      weeks,
      currentWeek,
      teachingTotal,
      weekStart,
      weekEnd,
      thisWeek,
      next14,
      open,
      upcoming,
      dueThisWeek,
      atRisk,
      loggedMinutes,
    };
  }, [
    courses.data,
    courses.isLoading,
    tasks.data,
    tasks.isLoading,
    events.data,
    events.isLoading,
    meetings.data,
    meetings.isLoading,
    assessments.data,
    labels.data,
    resources.data,
    focusSessions.data,
    today,
    semester,
    semesterList,
  ]);
}

/** Share of a course's assessed weight that has been graded. */
export function courseProgress(
  course: Course,
  assessments: { courseId: string; weight: number; gradeEarned?: number }[],
): number {
  const mine = assessments.filter((a) => a.courseId === course.id);
  const total = mine.reduce((n, a) => n + a.weight, 0);
  if (!total) return 0;
  const done = mine
    .filter((a) => a.gradeEarned !== undefined)
    .reduce((n, a) => n + a.weight, 0);
  return Math.round((done / total) * 100);
}

export function taskDueDate(t: Task): string | null {
  return t.dueAt ? toISODate(new Date(t.dueAt)) : null;
}
