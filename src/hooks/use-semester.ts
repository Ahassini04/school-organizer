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
import { FALL_2026_SEMESTER } from "@/lib/seed/uoft-fall-2026";
import type { Course, Task } from "@/lib/types";

export function useSemester() {
  const courses = useCollection("courses");
  const tasks = useCollection("tasks");
  const events = useCollection("academicEvents");
  const meetings = useCollection("courseMeetings");
  const assessments = useCollection("assessments");
  const labels = useCollection("labels");
  const resources = useCollection("resources");
  const focusSessions = useCollection("focusSessions");

  const today = toISODate(nowInToronto());
  const semester = FALL_2026_SEMESTER;

  return useMemo(() => {
    const courseList = courses.data ?? [];
    const taskList = tasks.data ?? [];
    const eventList = events.data ?? [];
    const meetingList = meetings.data ?? [];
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
      today,
      courses: courseList,
      courseById: byId,
      tasks: taskList,
      events: eventList,
      meetings: meetingList,
      assessments: assessments.data ?? [],
      labels: labels.data ?? [],
      resources: resources.data ?? [],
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
