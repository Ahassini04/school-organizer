"use client";

import { useMemo } from "react";
import { useSemester } from "@/hooks/use-semester";
import { expandMeetings } from "@/lib/calendar/occurrences";
import { dayOfWeek, eachDay, fmt, toISODate } from "@/lib/calendar/time";
import { ACCENT_VAR, MEETING_LABEL, cn } from "@/lib/ui";
import type { ISODate, Task } from "@/lib/types";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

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

  const days = eachDay(range.start, range.end);

  return (
    <div className="panel overflow-hidden p-0">
      <div className="border-line grid grid-cols-7 border-b">
        {DOW.map((d) => (
          <div key={d} className="label px-2 py-2 text-center">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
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
            Math.max(0, dayTasks.length - maxTasks);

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
              {/* ---- date ---- */}
              <div className="flex items-baseline justify-between">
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
                  <span className="num text-faint text-micro">{fmt.monthShort(d)}</span>
                )}
              </div>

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
      </div>
    </div>
  );
}
