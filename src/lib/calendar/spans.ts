import type { ISODate, Task } from "@/lib/types";
import { daysUntil, toISODate } from "./time";

/**
 * Working windows: the run of days between a task's start and its due date.
 *
 * A task carries both `startAt` and `dueAt`, but until now only the due date
 * was ever drawn — so an essay you gave yourself a week for looked exactly
 * like one you meant to do in an evening, and the week you had set aside for
 * it existed nowhere but in the editor you typed it into. These helpers turn
 * that pair into something the calendar can lay out as a bar and the board can
 * state in words.
 *
 * A window is only a window when it spans more than one day. Same-day work
 * stays a single due marker: a bar one column wide says nothing the due pill
 * did not already say, and it would cost that day a lane.
 */
export interface TaskWindow {
  start: ISODate;
  /** The due day — the window is inclusive of it. */
  end: ISODate;
  /** Whole days from start to due inclusive, so a Mon→Fri window is 5. */
  days: number;
}

/**
 * The window of a task, or null when it does not have one.
 *
 * A start on or after the due date is not a window. Reversed dates are a typo
 * the editor already warns about, and drawing a backwards bar for one would
 * turn a caught mistake into a rendering bug.
 */
export function taskWindow(task: Task): TaskWindow | null {
  if (!task.startAt || !task.dueAt) return null;
  const start = toISODate(new Date(task.startAt));
  const end = toISODate(new Date(task.dueAt));
  if (start >= end) return null;
  return { start, end, days: daysUntil(end, start) + 1 };
}

/** One task's bar as it appears in one week row of the grid. */
export interface SpanSegment {
  task: Task;
  window: TaskWindow;
  /** 1-based column in a Monday-first week, ready for `grid-column`. */
  column: number;
  /** Columns covered, so `column + span - 1` is the last day drawn. */
  span: number;
  /** Which stacked row of bars this sits on; 0 is the top one. */
  lane: number;
  /** The window began in an earlier week — draw a flat left edge. */
  continuesBefore: boolean;
  /** The due date is in a later week — draw a flat right edge. */
  continuesAfter: boolean;
}

/**
 * Pack a week's windows into lanes.
 *
 * Bars are laid out a week at a time because that is the unit the grid can
 * actually draw one in: a month row wraps, so a three-week window is three
 * separate bars that each have to know whether they are the piece with the
 * start cap, the piece with the deadline, or a middle piece with neither.
 *
 * Lane assignment is the usual greedy sweep — sorted by start, each bar takes
 * the topmost lane whose last bar has already ended. Longest-first within a
 * day keeps the long runs at the top, where they read as the backdrop that
 * shorter work sits against, and the id tiebreak keeps the order stable
 * between renders so a bar does not hop lanes when an unrelated task changes.
 */
export function layoutWeekSpans(
  tasks: Task[],
  weekStart: ISODate,
  weekEnd: ISODate,
): { segments: SpanSegment[]; lanes: number } {
  const windows = tasks
    .map((task) => ({ task, window: taskWindow(task) }))
    .filter(
      (x): x is { task: Task; window: TaskWindow } =>
        x.window !== null && x.window.start <= weekEnd && x.window.end >= weekStart,
    )
    .sort(
      (a, b) =>
        a.window.start.localeCompare(b.window.start) ||
        b.window.days - a.window.days ||
        a.task.id.localeCompare(b.task.id),
    );

  // Per lane, the last column it occupies. Sorted input means a bar can only
  // ever extend a lane rightwards, so one number per lane is enough.
  const lastColumn: number[] = [];
  const segments: SpanSegment[] = [];

  for (const { task, window } of windows) {
    const from = window.start < weekStart ? weekStart : window.start;
    const to = window.end > weekEnd ? weekEnd : window.end;
    const column = daysUntil(from, weekStart) + 1;
    const span = daysUntil(to, from) + 1;

    let lane = 0;
    while (lastColumn[lane] !== undefined && lastColumn[lane] >= column) lane++;
    lastColumn[lane] = column + span - 1;

    segments.push({
      task,
      window,
      column,
      span,
      lane,
      continuesBefore: window.start < weekStart,
      continuesAfter: window.end > weekEnd,
    });
  }

  return { segments, lanes: lastColumn.length };
}

/**
 * How much of the window is spent, in words and as a fraction.
 *
 * Phrased as position in the window rather than as time left, because that is
 * the question a window answers that a due date does not: "how far into the
 * stretch I set aside for this am I". A window still to open just states its
 * length — how long until it does is already there in the start date printed
 * beside this, and two counts on one line is one too many for a card.
 *
 * Days are counted inclusively: the first day is day 1, not day 0, since a
 * window that opens today has today allotted to it.
 */
export function describeWindow(
  window: TaskWindow,
  today: ISODate,
): { text: string; progress: number } {
  const elapsed = daysUntil(today, window.start) + 1;
  if (elapsed <= 0) return { text: `${window.days}d window`, progress: 0 };
  if (elapsed > window.days) return { text: `${window.days}d window`, progress: 100 };
  return {
    text: `day ${elapsed} of ${window.days}`,
    progress: (elapsed / window.days) * 100,
  };
}
