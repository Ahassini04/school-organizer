import type { Course, ISODate, Label, Priority } from "@/lib/types";
import { addDaysISO, dayOfWeek } from "@/lib/calendar/time";

/**
 * Quick-create grammar for the ⌘K palette. Everything is optional; whatever
 * isn't recognised stays in the title, so typing a bare sentence still works.
 *
 *   "a3 code generation @csc488 fri 6h !high #assignment"
 *
 *   @token   course, matched on code then title
 *   #token   label, matched on name
 *   !token   priority — high/med/low (h/m/l)
 *   Nh / Nm  estimate, hours or minutes
 *   a date   today | tomorrow | tmr | mon..sun | next <day> | in N days
 *            | YYYY-MM-DD | "sep 25" | "25 sep"
 */
export interface QuickTask {
  title: string;
  courseId?: string;
  labelIds: string[];
  priority: Priority;
  dueDate?: ISODate;
  estimatedMinutes?: number;
}

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DAY_NAMES = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

/**
 * Only exact day tokens count. Matching on a three-letter prefix would turn
 * "satellite" into Saturday and "monitor" into Monday.
 */
function weekdayIndex(w: string): number {
  const short = DAYS.indexOf(w);
  if (short >= 0) return short;
  const full = DAY_NAMES.indexOf(w);
  if (full >= 0) return full;
  return DAY_NAMES.findIndex((d) => `${d.slice(0, 4)}s` === w || `${d}s` === w);
}
const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const MONTH_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

function monthIndex(w: string): number {
  const bare = w.replace(/\.$/, "");
  const short = MONTHS.indexOf(bare);
  if (short >= 0) return short;
  const full = MONTH_NAMES.indexOf(bare);
  if (full >= 0) return full;
  return bare === "sept" ? 8 : -1;
}

const PRIORITY_WORDS: Record<string, Priority> = {
  h: "high",
  hi: "high",
  high: "high",
  urgent: "high",
  m: "medium",
  med: "medium",
  medium: "medium",
  l: "low",
  lo: "low",
  low: "low",
};

/** Next occurrence of a weekday, always strictly in the future. */
function nextWeekday(from: ISODate, target: number, skipAWeek: boolean): ISODate {
  const delta = (target - dayOfWeek(from) + 7) % 7 || 7;
  return addDaysISO(from, skipAWeek ? delta + 7 : delta);
}

/** Resolve a bare month/day to the nearest sensible year (never far past). */
function monthDay(month: number, day: number, today: ISODate): ISODate {
  const year = Number(today.slice(0, 4));
  const iso = (y: number) =>
    `${y}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const thisYear = iso(year);
  return thisYear >= addDaysISO(today, -14) ? thisYear : iso(year + 1);
}

export function parseQuickTask(
  input: string,
  today: ISODate,
  courses: Course[] = [],
  labels: Label[] = [],
): QuickTask {
  const words = input.trim().split(/\s+/).filter(Boolean);
  const kept: string[] = [];

  const out: QuickTask = { title: "", labelIds: [], priority: "medium" };

  for (let i = 0; i < words.length; i += 1) {
    const raw = words[i];
    const w = raw.toLowerCase();
    const next = (words[i + 1] ?? "").toLowerCase();

    // @course
    if (w.startsWith("@") && w.length > 1) {
      const q = w.slice(1);
      const hit =
        courses.find((c) => c.code.toLowerCase() === q) ??
        courses.find((c) => c.code.toLowerCase().startsWith(q)) ??
        courses.find((c) => c.title.toLowerCase().includes(q));
      if (hit) {
        out.courseId = hit.id;
        continue;
      }
    }

    // #label
    if (w.startsWith("#") && w.length > 1) {
      const q = w.slice(1).replace(/-/g, " ");
      const hit =
        labels.find((l) => l.name.toLowerCase() === q) ??
        labels.find((l) => l.name.toLowerCase().startsWith(q));
      if (hit) {
        if (!out.labelIds.includes(hit.id)) out.labelIds.push(hit.id);
        continue;
      }
    }

    // !priority
    if (w.startsWith("!") && PRIORITY_WORDS[w.slice(1)]) {
      out.priority = PRIORITY_WORDS[w.slice(1)];
      continue;
    }

    // estimate: 3h, 1.5h, 90m
    const est = /^(\d+(?:\.\d+)?)(h|hr|hrs|m|min|mins)$/.exec(w);
    if (est) {
      const n = Number(est[1]);
      out.estimatedMinutes = est[2].startsWith("h") ? Math.round(n * 60) : Math.round(n);
      continue;
    }

    // an explicit ISO date
    if (/^\d{4}-\d{2}-\d{2}$/.test(w)) {
      out.dueDate = w;
      continue;
    }

    // "due" is a connector, not part of the title, when a date follows
    if (w === "due" && i + 1 < words.length) continue;

    if (w === "today" || w === "tonight") {
      out.dueDate = today;
      continue;
    }
    if (w === "tomorrow" || w === "tmr" || w === "tmrw") {
      out.dueDate = addDaysISO(today, 1);
      continue;
    }

    // "next friday" — the one after this coming Friday
    if (w === "next" && weekdayIndex(next) >= 0) {
      out.dueDate = nextWeekday(today, weekdayIndex(next), true);
      i += 1;
      continue;
    }
    if (w === "next" && (next === "week" || next === "monday")) {
      out.dueDate = nextWeekday(today, 1, false);
      i += 1;
      continue;
    }

    // "in 3 days" / "in 2 weeks"
    if (w === "in" && /^\d+$/.test(next)) {
      const unit = (words[i + 2] ?? "").toLowerCase();
      if (unit.startsWith("day")) {
        out.dueDate = addDaysISO(today, Number(next));
        i += 2;
        continue;
      }
      if (unit.startsWith("week")) {
        out.dueDate = addDaysISO(today, Number(next) * 7);
        i += 2;
        continue;
      }
    }

    // bare weekday
    const dayIdx = weekdayIndex(w);
    if (dayIdx >= 0) {
      out.dueDate = nextWeekday(today, dayIdx, false);
      continue;
    }

    // "sep 25" and "25 sep"
    const monIdx = monthIndex(w);
    if (monIdx >= 0 && /^\d{1,2}$/.test(next)) {
      out.dueDate = monthDay(monIdx, Number(next), today);
      i += 1;
      continue;
    }
    if (/^\d{1,2}$/.test(w) && monthIndex(next) >= 0) {
      out.dueDate = monthDay(monthIndex(next), Number(w), today);
      i += 1;
      continue;
    }

    kept.push(raw);
  }

  out.title = kept.join(" ").trim();
  return out;
}
