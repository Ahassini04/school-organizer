"use client";

import { useMemo } from "react";
import { useSemester } from "@/hooks/use-semester";
import { expandMeetings } from "@/lib/calendar/occurrences";
import { eachDay, fmt, toISODate } from "@/lib/calendar/time";
import { ACCENT_VAR, MEETING_LABEL, cn } from "@/lib/ui";
import type { ISODate, Task } from "@/lib/types";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Two letters in compact mode: one letter makes Saturday and Sunday identical. */
const DOW_SHORT = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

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
  compact = false,
  onDayClick,
  onTaskClick,
}: {
  range: { start: ISODate; end: ISODate };
  hidden?: Set<string>;
  /** Overview mode: shorter cells, meetings collapsed to coloured pips. */
  compact?: boolean;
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

  const dueByDay = useMemo(() => {
    const map = new Map<ISODate, Task[]>();
    for (const t of s.tasks) {
      if (!t.dueAt) continue;
      if (t.courseId && skip.has(t.courseId)) continue;
      const d = toISODate(new Date(t.dueAt));
      if (!map.has(d)) map.set(d, []);
      map.get(d)!.push(t);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.tasks, hidden]);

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

  const days = eachDay(range.start, range.end);

  return (
    <div className="panel overflow-hidden p-0">
      <div className="border-line grid grid-cols-7 border-b">
        {DOW.map((d, i) => (
          <div key={d} className="label px-2 py-2 text-center">
            {compact ? DOW_SHORT[i] : d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const closed = s.closedDays.has(d);
          const inTerm = d >= s.semester.startDate && d <= s.semester.endDate;
          const dayEvents = eventsByDay.get(d) ?? [];
          const dayMeetings = occurrences.filter((o) => o.date === d);
          const dayTasks = dueByDay.get(d) ?? [];
          const isToday = d === s.today;

          return (
            <div
              key={d}
              onClick={onDayClick ? () => onDayClick(d) : undefined}
              title={onDayClick ? `Add a task due ${d}` : undefined}
              className={cn(
                "border-line border-r border-b p-1.5 transition-colors last:border-r-0",
                compact ? "min-h-[74px]" : "min-h-[112px]",
                onDayClick && "cursor-pointer hover:bg-[rgba(255,255,255,0.04)]",
                closed && "bg-[rgba(201,79,94,0.06)]",
                !inTerm && "opacity-45",
                isToday && "bg-[rgba(61,138,219,0.09)]",
              )}
            >
              <div className="mb-1 flex items-baseline gap-1.5">
                <span
                  className={cn(
                    "num text-[11px]",
                    isToday ? "font-semibold text-[var(--info)]" : "text-muted",
                  )}
                >
                  {fmt.dayNum(d)}
                </span>
                {fmt.dayNum(d) === "1" && (
                  <span className="num text-faint text-[9px]">{fmt.monthShort(d)}</span>
                )}
              </div>

              {dayEvents.map((title) => (
                <p
                  key={title}
                  className="num text-danger mb-1 truncate rounded-[2px] bg-[rgba(201,79,94,0.16)] px-1 py-0.5 text-[9px]"
                  title={title}
                >
                  {title}
                </p>
              ))}

              {/* Compact mode collapses a day's classes to one pip per course:
                  on the Overview the shape of the week matters, not the times. */}
              {compact
                ? dayMeetings.length > 0 && (
                    <div className="mb-1 flex flex-wrap gap-0.5">
                      {dayMeetings.map((m) => (
                        <span
                          key={m.id}
                          className="h-1 w-3 rounded-full"
                          style={{ background: ACCENT_VAR[m.course.accent] }}
                          title={`${m.course.code} ${MEETING_LABEL[m.meeting.kind]} · ${m.startTime}`}
                        />
                      ))}
                    </div>
                  )
                : dayMeetings.map((m) => (
                    <p
                      key={m.id}
                      className="text-ink-dim mb-0.5 flex items-center gap-1 truncate text-[10px]"
                      title={`${m.course.code} ${MEETING_LABEL[m.meeting.kind]} · ${m.startTime} · ${m.meeting.location ?? ""}`}
                    >
                      <span
                        className="inline-block h-2.5 w-0.5 shrink-0 rounded-full"
                        style={{ background: ACCENT_VAR[m.course.accent] }}
                      />
                      <span className="num text-faint shrink-0">{m.startTime}</span>
                      <span className="truncate">{m.course.code}</span>
                    </p>
                  ))}

              {dayTasks.slice(0, compact ? 2 : undefined).map((t) => {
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
                      "mt-0.5 truncate rounded-[2px] px-1 py-0.5 text-[9.5px]",
                      onTaskClick && "cursor-pointer hover:brightness-125",
                      t.status === "done" && "line-through opacity-55",
                    )}
                    style={{
                      background: c
                        ? `color-mix(in srgb, ${ACCENT_VAR[c.accent]} 20%, transparent)`
                        : "var(--track)",
                    }}
                    title={t.title}
                  >
                    {compact ? t.title : `due · ${t.title}`}
                  </p>
                );
              })}

              {compact && dayTasks.length > 2 && (
                <p className="num text-faint mt-0.5 text-[9px]">
                  +{dayTasks.length - 2} more
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
