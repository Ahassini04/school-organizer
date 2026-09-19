import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { AccentKey, MeetingKind, Priority, TaskStatus } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Six course colours, separated by measurement rather than by eye — see the
 * note on `--c1`..`--c6` in globals.css. `magenta` and `moss` are legacy keys
 * that used to alias onto c2/c3; they now point at real distinct hues, so a
 * course stored under one is no longer a duplicate of another course.
 */
export const ACCENT_VAR: Record<AccentKey, string> = {
  cobalt: "var(--c1)",
  ember: "var(--c2)",
  citrus: "var(--c3)",
  teal: "var(--c4)",
  cyan: "var(--c5)",
  coral: "var(--c6)",
  magenta: "var(--c6)",
  moss: "var(--c4)",
  slate: "var(--muted)",
};

/** The colours offered when creating a course, in palette order. */
export const COURSE_ACCENTS: AccentKey[] = [
  "cobalt",
  "ember",
  "citrus",
  "teal",
  "cyan",
  "coral",
];

export const STATUS_ORDER: TaskStatus[] = ["todo", "in_progress", "blocked", "done"];

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
};

export const MEETING_LABEL: Record<MeetingKind, string> = {
  lecture: "Lecture",
  tutorial: "Tutorial",
  lab: "Lab",
  ta_hours: "TA hours",
  office_hours: "Office hours",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

/** Urgency drives semantic colour, which is kept separate from course hue. */
export function urgency(daysAway: number | null): {
  tone: "ok" | "warn" | "danger" | "none";
  text: string;
} {
  if (daysAway === null) return { tone: "none", text: "No date" };
  if (daysAway < 0) return { tone: "danger", text: `${Math.abs(daysAway)}d overdue` };
  if (daysAway === 0) return { tone: "danger", text: "Due today" };
  if (daysAway === 1) return { tone: "warn", text: "Due tomorrow" };
  if (daysAway <= 7) return { tone: "warn", text: `${daysAway}d left` };
  return { tone: "ok", text: `${daysAway}d left` };
}

export const TONE_COLOR: Record<string, string> = {
  ok: "var(--ok)",
  warn: "var(--warn)",
  danger: "var(--danger)",
  none: "var(--muted)",
};

/**
 * Soonest first, undated last.
 *
 * Undated work is not "due at the epoch" and not "due infinitely far away" —
 * it has no place on a date axis at all, so it sinks to the bottom instead of
 * distorting either end of the list. ISO instants are all UTC here, so a
 * string compare is a date compare.
 */
export function byDueDate(a: { dueAt?: string }, b: { dueAt?: string }): number {
  if (!a.dueAt && !b.dueAt) return 0;
  if (!a.dueAt) return 1;
  if (!b.dueAt) return -1;
  return a.dueAt < b.dueAt ? -1 : a.dueAt > b.dueAt ? 1 : 0;
}

/**
 * Earliest start first, undated last. A task with no `startAt` starts no later
 * than its deadline, so it slots in at `dueAt`; equal starts fall back to the
 * sooner deadline.
 */
export function byStartDate(
  a: { startAt?: string; dueAt?: string },
  b: { startAt?: string; dueAt?: string },
): number {
  return (
    byDueDate({ dueAt: a.startAt ?? a.dueAt }, { dueAt: b.startAt ?? b.dueAt }) ||
    byDueDate(a, b)
  );
}
