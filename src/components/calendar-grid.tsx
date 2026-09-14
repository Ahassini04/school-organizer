"use client";

import { useMemo } from "react";
import { useSemester } from "@/hooks/use-semester";
import { expandMeetings } from "@/lib/calendar/occurrences";
import { layoutWeekSpans, taskWindow } from "@/lib/calendar/spans";
import { dayOfWeek, eachDay, fmt, toISODate } from "@/lib/calendar/time";
import { ACCENT_VAR, MEETING_LABEL, cn } from "@/lib/ui";
import type { ISODate, Task } from "@/lib/types";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/* ---- working-window bars ----
   A window crosses days, so it cannot live inside a day cell: the bars are
   drawn in an overlay laid over each week row, which means their vertical
   position has to be stated in pixels rather than taken from the flow. These
   four numbers are the cell's own padding, date line and gap, and the day
   cell reserves exactly `lanes` worth of height at the same offset so the
   overlay never covers anything. Change one here and change it there. */
const CELL_PAD = 8; // p-2 on the day cell
const DATE_ROW = 20; // the h-5 date line
const ROW_GAP = 4; // gap-1 between cell rows
const LANE_H = 18;
const LANE_GAP = 3;
const SPAN_TOP = CELL_PAD + DATE_ROW + ROW_GAP;

/** Lanes past this fold into the day's "+N more" rather than growing the row. */
const MAX_LANES = 3;

/**
 * The month/week grid, shared by the Calendar page and the Overview.
 *
 * It renders three layers on one day cell: academic events (closures and
 * reading week) as a background band, expanded class meetings, and tasks due.
 * Meetings come from `expandMeetings`, so they correctly stop generating
 * during reading week and after the last day of classes.
 */
export function CalendarGrid({
  range,
  hidden,
  focusMonth,
  onDayClick,
  onTaskClick,
}: {
  range: { start: ISODate; end: ISODate };
  hidden?: Set<string>;
  /** `YYYY-MM` of the month being shown, so padding days can be dimmed. */
  focusMonth?: string;
  onDayClick?: (day: ISODate) => void;
  onTaskClick?: (task: Task) => void;
}) {
  const s = useSemester();
  const skip = hidden ?? new Set<string>();

  const occurrences = useMemo(
    () =>
      expandMeetings({
        meetings: s.meetings.filter((m) => !skip.has(m.courseId)),
        courses: s.courses,
        events: s.events,
        from: range.start,
        to: range.end,
        termStart: s.semester.startDate,
        termEnd: s.semester.endDate,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [s.meetings, s.courses, s.events, range.start, range.end, s.semester, hidden],
  );

  /**
   * Work that spans days. These leave the per-day list and become bars, so a
   * task you gave yourself a week for is drawn as that week rather than as a
   * single mark on the day it happens to be due. Rendering both would say the
   * same thing twice on the deadline.
   */
  const spanning = useMemo(
    () => s.tasks.filter((t) => !(t.courseId && skip.has(t.courseId)) && taskWindow(t)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [s.tasks, hidden],
  );
  const spanningIds = useMemo(() => new Set(spanning.map((t) => t.id)), [spanning]);

  const dueByDay = useMemo(() => {
    const map = new Map<ISODate, Task[]>();
    for (const t of s.tasks) {
      if (!t.dueAt) continue;
      if (spanningIds.has(t.id)) continue;
      if (t.courseId && skip.has(t.courseId)) continue;
      const d = toISODate(new Date(t.dueAt));
      if (!map.has(d)) map.set(d, []);
      map.get(d)!.push(t);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.tasks, spanningIds, hidden]);

  /**
   * Graded work lands on the calendar the moment it is created — a midterm you
   * entered on the course page and then could not see next to the week it
   * falls in was the whole reason to have a calendar.
   */
  const assessmentsByDay = useMemo(() => {
    const map = new Map<ISODate, typeof s.assessments>();
    for (const a of s.assessments) {
      if (!a.dueAt) continue;
      if (skip.has(a.courseId)) continue;
      const d = toISODate(new Date(a.dueAt));
      if (!map.has(d)) map.set(d, []);
      map.get(d)!.push(a);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.assessments, hidden]);

  const eventsByDay = useMemo(() => {
    const map = new Map<ISODate, string[]>();
    for (const e of s.events) {
      for (const d of eachDay(e.startDate, e.endDate)) {
        if (!map.has(d)) map.set(d, []);
        map.get(d)!.push(e.title);
      }
    }
    return map;
  }, [s.events]);

  // Whole Monday-aligned weeks always, for both views — see `calendarRange`.
  // The rows exist as real elements because a window bar spans columns, and a
  // bar can only be positioned against the row it is drawn over.
  const days = eachDay(range.start, range.end);
  const weeks: ISODate[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  return (
    <div className="panel overflow-hidden p-0">
      <div className="border-line grid grid-cols-7 border-b">
        {DOW.map((d) => (
          <div key={d} className="label px-2 py-2 text-center">
            {d}
          </div>
        ))}
      </div>
      {weeks.map((week) => {
        const { segments, lanes } = layoutWeekSpans(
          spanning,
          week[0],
          week[week.length - 1],
        );
        const bars = segments.filter((seg) => seg.lane < MAX_LANES);
        const laneCount = Math.min(lanes, MAX_LANES);

        // A window that did not get a lane still has to be counted somewhere,
        // or a busy week would quietly drop work off the calendar entirely.
        const foldedSpans = new Map<ISODate, number>();
        for (const seg of segments) {
          if (seg.lane < MAX_LANES) continue;
          for (let i = 0; i < seg.span; i++) {
            const d = week[seg.column - 1 + i];
            foldedSpans.set(d, (foldedSpans.get(d) ?? 0) + 1);
          }
        }

        return (
          <div key={week[0]} className="relative grid grid-cols-7">
            {week.map((d) => {
              const closed = s.closedDays.has(d);
              const inTerm = d >= s.semester.startDate && d <= s.semester.endDate;
              const inMonth = !focusMonth || d.slice(0, 7) === focusMonth;
              const dayEvents = eventsByDay.get(d) ?? [];
              const dayMeetings = occurrences.filter((o) => o.date === d);
              const dayTasks = dueByDay.get(d) ?? [];
              const dayAssessments = assessmentsByDay.get(d) ?? [];
              const isToday = d === s.today;
              const weekend = [0, 6].includes(dayOfWeek(d));

              const maxMeetings = 6;
              const maxTasks = 8;
              const hiddenCount =
                Math.max(0, dayMeetings.length - maxMeetings) +
                Math.max(0, dayTasks.length - maxTasks) +
                (foldedSpans.get(d) ?? 0);

              return (
                <div
                  key={d}
                  onClick={onDayClick ? () => onDayClick(d) : undefined}
                  title={onDayClick ? `Add a task due ${d}` : undefined}
                  className={cn(
                    "border-line flex min-h-[128px] flex-col gap-1 border-r border-b p-2 transition-colors last:border-r-0",
                    onDayClick && "cursor-pointer hover:bg-[rgba(127,178,255,0.09)]",
                    weekend && "bg-[rgba(0,0,0,0.16)]",
                    closed && "bg-[rgba(201,79,94,0.07)]",
                    !inMonth && "opacity-40",
                    !inTerm && "opacity-45",
                    isToday && "bg-[rgba(61,138,219,0.1)]",
                  )}
                >
                  {/* ---- date ----
                   A fixed height, because the window bars are positioned
                   against it from outside the cell. */}
                  <div className="flex h-5 items-baseline justify-between">
                    <span
                      className={cn(
                        "num text-meta grid h-5 min-w-5 place-items-center rounded-full px-1",
                        isToday
                          ? "bg-[var(--info)] font-medium text-[var(--ground)]"
                          : "text-muted",
                      )}
                    >
                      {fmt.dayNum(d)}
                    </span>
                    {fmt.dayNum(d) === "1" && (
                      <span className="num text-faint text-micro">
                        {fmt.monthShort(d)}
                      </span>
                    )}
                  </div>

                  {/* The hole the window bars are drawn into. Every cell in the
                  week reserves the same height whether or not a bar crosses
                  it, which is what keeps one bar straight across seven. */}
                  {laneCount > 0 && (
                    <div
                      aria-hidden
                      style={{ height: laneCount * LANE_H + (laneCount - 1) * LANE_GAP }}
                    />
                  )}

                  {/* ---- closures and reading week ---- */}
                  {dayEvents.slice(0, 1).map((title) => (
                    <p
                      key={title}
                      className="num text-danger text-micro truncate rounded-xs bg-[rgba(201,79,94,0.18)] px-1.5 py-0.5"
                      title={title}
                    >
                      {title}
                    </p>
                  ))}

                  {/* ---- classes: the thing the calendar is mostly for ---- */}
                  {dayMeetings.slice(0, maxMeetings).map((m) => (
                    <p
                      key={m.id}
                      className="text-micro flex items-center gap-1.5 truncate rounded-xs py-0.5"
                      style={{
                        background: `color-mix(in srgb, ${ACCENT_VAR[m.course.accent]} 15%, transparent)`,
                        paddingLeft: 4,
                        paddingRight: 4,
                      }}
                      title={`${m.course.code} · ${MEETING_LABEL[m.meeting.kind]} · ${m.startTime}–${m.endTime}${m.meeting.location ? ` · ${m.meeting.location}` : ""}`}
                    >
                      <span
                        className="h-3 w-[2px] shrink-0 rounded-full"
                        style={{ background: ACCENT_VAR[m.course.accent] }}
                      />
                      <span className="num text-faint shrink-0">{m.startTime}</span>
                      <span
                        className="num truncate"
                        style={{ color: ACCENT_VAR[m.course.accent] }}
                      >
                        {m.course.code}
                      </span>
                      <span className="text-muted truncate">
                        {MEETING_LABEL[m.meeting.kind]}
                      </span>
                    </p>
                  ))}

                  {/* ---- graded work ----
                   Above tasks on purpose: on a crowded day the midterm is the
                   thing you need to see, and it is the one item here you
                   cannot reschedule. */}
                  {dayAssessments.map((a) => {
                    const c = s.courseById.get(a.courseId);
                    const accent = c ? ACCENT_VAR[c.accent] : "var(--muted)";
                    return (
                      <p
                        key={a.id}
                        className="text-micro flex items-center gap-1.5 truncate rounded-xs px-1.5 py-0.5 font-medium"
                        style={{
                          color: accent,
                          background: `color-mix(in srgb, ${accent} 20%, transparent)`,
                          boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${accent} 40%, transparent)`,
                        }}
                        title={`${c ? `${c.code} · ` : ""}${a.title}${a.weight ? ` · ${a.weight}% of final` : ""}`}
                      >
                        <span className="truncate">{a.title}</span>
                        {a.weight > 0 && (
                          <span className="num text-micro ml-auto shrink-0 opacity-80">
                            {a.weight}%
                          </span>
                        )}
                      </p>
                    );
                  })}

                  {/* ---- work due ---- */}
                  {dayTasks.slice(0, maxTasks).map((t) => {
                    const c = t.courseId ? s.courseById.get(t.courseId) : undefined;
                    return (
                      <p
                        key={t.id}
                        onClick={
                          onTaskClick
                            ? (e) => {
                                e.stopPropagation();
                                onTaskClick(t);
                              }
                            : undefined
                        }
                        className={cn(
                          "text-micro flex items-center gap-1.5 truncate rounded-xs border-l-2 px-1.5 py-0.5",
                          onTaskClick && "cursor-pointer hover:brightness-125",
                          t.status === "done" && "line-through opacity-55",
                        )}
                        style={{
                          borderColor: c ? ACCENT_VAR[c.accent] : "var(--muted)",
                          background: "var(--panel-raised)",
                        }}
                        title={`Due: ${t.title}`}
                      >
                        <span className="truncate">{t.title}</span>
                      </p>
                    );
                  })}

                  {hiddenCount > 0 && (
                    <p className="num text-faint text-micro">+{hiddenCount} more</p>
                  )}
                </div>
              );
            })}

            {/* ---- working windows ----
                One layer over the whole week, on the same seven columns as
                the cells beneath it, so a bar is a single element spanning
                real days instead of a stripe repeated in each cell and left
                to line up by luck. Transparent to the pointer except on the
                bars, or it would swallow the click that adds a task. */}
            <div
              className="pointer-events-none absolute inset-0 grid grid-cols-7 items-start"
              style={{ paddingTop: SPAN_TOP }}
            >
              {bars.map((seg) => {
                const t = seg.task;
                const c = t.courseId ? s.courseById.get(t.courseId) : undefined;
                const accent = c ? ACCENT_VAR[c.accent] : "var(--muted)";
                const done = t.status === "done";
                const first = week[seg.column - 1];
                const last = week[seg.column - 1 + seg.span - 1];
                const outside =
                  Boolean(focusMonth) &&
                  first.slice(0, 7) !== focusMonth &&
                  last.slice(0, 7) !== focusMonth;

                return (
                  <div
                    key={t.id}
                    style={{
                      // Every bar is pinned to row 1 and offset by hand.
                      // Auto-placement will not let two items share a column,
                      // so without this an overlapping pair lands in a second
                      // implicit row and the lane offsets stack on top of a
                      // row height nobody asked for.
                      gridRow: 1,
                      gridColumn: `${seg.column} / span ${seg.span}`,
                      marginTop: seg.lane * (LANE_H + LANE_GAP),
                      height: LANE_H,
                      // Inset by the cell padding at a real end; flush at a
                      // clipped one, so a window that crosses Sunday reads as
                      // continuing rather than as two separate pieces.
                      paddingLeft: seg.continuesBefore ? 0 : CELL_PAD,
                      paddingRight: seg.continuesAfter ? 0 : CELL_PAD,
                    }}
                    className={cn(outside && "opacity-40")}
                  >
                    <button
                      type="button"
                      onClick={onTaskClick ? () => onTaskClick(t) : undefined}
                      title={`${c ? `${c.code} · ` : ""}${t.title} — ${seg.window.days}-day window: ${fmt.full(seg.window.start)} → due ${fmt.full(seg.window.end)}`}
                      className={cn(
                        "pointer-events-auto flex h-full w-full items-center overflow-hidden rounded-xs text-left",
                        "focus-visible:outline-2 focus-visible:outline-[var(--info)]",
                        seg.continuesBefore && "rounded-l-none",
                        seg.continuesAfter && "rounded-r-none",
                        onTaskClick && "cursor-pointer hover:brightness-125",
                        done && "opacity-55",
                      )}
                      style={{
                        background: `color-mix(in srgb, ${accent} 13%, transparent)`,
                        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${accent} 32%, transparent)`,
                      }}
                    >
                      {/* Both ends are drawn, and the deadline is the heavier
                          of the two: the start is a day you can slip, the due
                          date is not. */}
                      {!seg.continuesBefore && (
                        <span
                          className="h-full w-[2px] shrink-0"
                          style={{ background: accent }}
                        />
                      )}
                      <span className="flex min-w-0 flex-1 items-center gap-1.5 px-1.5">
                        {seg.continuesBefore && (
                          <span className="num text-faint text-micro shrink-0">‹</span>
                        )}
                        <span
                          className={cn("text-micro truncate", done && "line-through")}
                        >
                          {t.title}
                        </span>
                        {seg.span > 1 && (
                          <span className="num text-faint text-micro ml-auto shrink-0">
                            {seg.window.days}d
                          </span>
                        )}
                        {seg.continuesAfter && (
                          <span className="num text-faint text-micro shrink-0">›</span>
                        )}
                      </span>
                      {!seg.continuesAfter && (
                        <span
                          className="h-full w-[4px] shrink-0"
                          style={{ background: accent }}
                        />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
