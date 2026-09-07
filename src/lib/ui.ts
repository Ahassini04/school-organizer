import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { AccentKey, MeetingKind, Priority, TaskStatus } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Courses are colour-coded from a three-slot palette validated for
 * colourblind separation against Deep Field's navy. A fourth course would
 * need the palette re-checked rather than a new hue invented.
 */
export const ACCENT_VAR: Record<AccentKey, string> = {
  cobalt: "var(--c1)",
  ember: "var(--c2)",
  citrus: "var(--c3)",
  magenta: "var(--c2)",
  moss: "var(--c3)",
  slate: "var(--muted)",
};

export const STATUS_ORDER: TaskStatus[] = [
  "backlog",
  "todo",
  "in_progress",
  "blocked",
  "done",
];

export const STATUS_LABEL: Record<TaskStatus, string> = {
  backlog: "Backlog",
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

/**
 * Durations for display. Two decimal places on an estimate is false
 * precision — nobody plans "6.67h" of work — so sub-hour values read in
 * minutes and everything else rounds to a single decimal.
 */
export function hours(minutes: number | undefined): string {
  if (!minutes) return "—";
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const h = minutes / 60;
  const rounded = Math.round(h * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}h`;
}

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
