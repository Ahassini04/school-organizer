import type { ISODate } from "@/lib/types";
import { addDaysISO, fmt } from "./time";

/**
 * Repeating tasks and assessments.
 *
 * These are *materialised*, not stored as a rule: a weekly quiz becomes ten
 * rows sharing a `seriesId`, not one row expanded at render time. Class
 * meetings go the other way (see `occurrences.ts`) and that is the right call
 * there, because a meeting carries no state — it is the same fact every week.
 * A task is not: each week's copy has its own status, its own board position,
 * its own completion, and each quiz has its own mark. A virtual occurrence has
 * nowhere to put any of that, and every consumer — the board, the grade
 * projection, the calendar — would have to learn about series to work around
 * it. Ten real rows cost nothing at one student's scale.
 */
export type RepeatFreq = "none" | "weekly" | "biweekly";

export const REPEAT_OPTIONS: { value: RepeatFreq; label: string }[] = [
  { value: "none", label: "Does not repeat" },
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Every 2 weeks" },
];

const STRIDE: Record<RepeatFreq, number> = { none: 0, weekly: 7, biweekly: 14 };

/**
 * A ceiling on one dialog's output. A term holds ~14 weekly occurrences, so
 * anything approaching this is a mistyped year in the "until" field, and the
 * cost of that mistake is rows the user has to delete by hand.
 */
export const MAX_OCCURRENCES = 60;

export interface RepeatPlan {
  /** Every date the series lands on, in order. Empty when there is no first. */
  dates: ISODate[];
  /** Dates the cadence hit that were dropped for a closure or reading week. */
  skipped: ISODate[];
  /** True when `MAX_OCCURRENCES` cut the series short of `until`. */
  capped: boolean;
}

/**
 * Expand a weekly cadence from `first` through `until`.
 *
 * Two rules worth stating. A skipped date is *dropped, not moved* — the
 * cadence keeps its original phase, so a Monday series stays on Mondays
 * instead of walking forward a week every time reading week intervenes. And
 * `first` is always kept even if it falls on a closed day: the user typed that
 * date, and silently relocating an explicit choice is worse than honouring an
 * odd one.
 */
export function planRepeat(opts: {
  first: ISODate;
  until: ISODate;
  freq: RepeatFreq;
  /** Days classes do not run; generated occurrences on these are dropped. */
  skip?: Set<ISODate>;
}): RepeatPlan {
  const { first, until, freq, skip } = opts;
  if (!first) return { dates: [], skipped: [], capped: false };
  if (freq === "none") return { dates: [first], skipped: [], capped: false };

  const stride = STRIDE[freq];
  const dates: ISODate[] = [first];
  const skipped: ISODate[] = [];
  let capped = false;

  for (let d = addDaysISO(first, stride); d <= until; d = addDaysISO(d, stride)) {
    if (dates.length >= MAX_OCCURRENCES) {
      capped = true;
      break;
    }
    if (skip?.has(d)) skipped.push(d);
    else dates.push(d);
  }

  return { dates, skipped, capped };
}

/**
 * One line telling the user exactly how many rows Save is about to create.
 * The count is the whole point: this is the only control in the app where one
 * click writes dozens of records, so it should never be a surprise.
 */
export function describeRepeat(plan: RepeatPlan, noun: string): string | undefined {
  if (plan.dates.length < 2) return undefined;
  const last = plan.dates[plan.dates.length - 1];
  const parts = [`Creates ${plan.dates.length} ${noun}s, through ${fmt.full(last)}.`];
  if (plan.skipped.length > 0) {
    parts.push(
      `${plan.skipped.length} skipped for reading week or a closure (${plan.skipped
        .map(fmt.full)
        .join(", ")}).`,
    );
  }
  if (plan.capped) parts.push(`Stopped at the ${MAX_OCCURRENCES}-item limit.`);
  return parts.join(" ");
}
