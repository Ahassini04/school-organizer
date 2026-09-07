"use client";

import { useMemo, useState } from "react";
import { useSemester } from "@/hooks/use-semester";
import { Chip, Dot } from "@/components/ui/bits";
import { AddButton } from "@/components/ui/form";
import { TaskEditor, type TaskDraft } from "@/components/editors/task-editor";
import { atTime } from "@/lib/calendar/time";
import { ACCENT_VAR, MEETING_LABEL, cn } from "@/lib/ui";
import { expandMeetings } from "@/lib/calendar/occurrences";
import { eachDay, fmt, toISODate, weekBounds } from "@/lib/calendar/time";
import type { ISODate } from "@/lib/types";

type View = "week" | "month";

export default function CalendarPage() {
  const s = useSemester();
  const [view, setView] = useState<View>("week");
  const [offset, setOffset] = useState(0);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState<TaskDraft | null>(null);

  const range = useMemo(() => {
    if (view === "week") {
      const base = shift(weekBounds(s.today).start, offset * 7);
      const { start, end } = weekBounds(base);
      return { start, end };
    }
    const first = shiftMonth(s.today, offset);
    const start = weekBounds(monthStart(first)).start;
    const end = weekBounds(monthEnd(first)).end;
    return { start, end };
  }, [view, offset, s.today]);

  const occurrences = useMemo(
    () =>
      expandMeetings({
        meetings: s.meetings.filter((m) => !hidden.has(m.courseId)),
        courses: s.courses,
        events: s.events,
        from: range.start,
        to: range.end,
        termStart: s.semester.startDate,
        termEnd: s.semester.endDate,
      }),
    [s.meetings, s.courses, s.events, range, s.semester, hidden],
  );

  const days = eachDay(range.start, range.end);

  const tasks = s.tasks;
  const dueByDay = useMemo(() => {
    const map = new Map<ISODate, typeof tasks>();
    for (const t of tasks) {
      if (!t.dueAt) continue;
      if (t.courseId && hidden.has(t.courseId)) continue;
      const d = toISODate(new Date(t.dueAt));
      if (!map.has(d)) map.set(d, []);
      map.get(d)!.push(t);
    }
    return map;
  }, [tasks, hidden]);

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

  if (s.loading) return <p className="label">Loading…</p>;

  const toggle = (id: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">Calendar</h1>
          <p className="num text-muted mt-1.5 text-[11px]">
            {fmt.full(range.start)} — {fmt.full(range.end)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setOffset((o) => o - 1)} className="nav-btn">
            ←
          </button>
          <button onClick={() => setOffset(0)} className="nav-btn">
            today
          </button>
          <button onClick={() => setOffset((o) => o + 1)} className="nav-btn">
            →
          </button>
          <span className="bg-line mx-1 h-4 w-px" />
          <AddButton onClick={() => setDraft({ defaults: {} })}>task</AddButton>
          <span className="bg-line mx-1 h-4 w-px" />
          {(["week", "month"] as View[]).map((v) => (
            <button
              key={v}
              onClick={() => {
                setView(v);
                setOffset(0);
              }}
              className={cn("nav-btn", view === v && "!text-ink !border-line-strong")}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {s.courses.map((c) => (
          <button
            key={c.id}
            onClick={() => toggle(c.id)}
            className={cn(
              "num flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-opacity",
              hidden.has(c.id)
                ? "border-line text-faint opacity-50"
                : "border-line text-ink-dim",
            )}
          >
            <Dot color={ACCENT_VAR[c.accent]} />
            {c.code}
          </button>
        ))}
      </div>

      <div className="panel overflow-hidden p-0">
        <div className="border-line grid grid-cols-7 border-b">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div key={d} className="label px-2 py-2 text-center">
              {d}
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
            return (
              <div
                key={d}
                onClick={() =>
                  setDraft({ defaults: { dueAt: atTime(d, "23:59").toISOString() } })
                }
                title={`Add a task due ${d}`}
                className={cn(
                  "border-line min-h-[112px] cursor-pointer border-r border-b p-1.5 transition-colors last:border-r-0 hover:bg-[rgba(255,255,255,0.03)]",
                  closed && "bg-[rgba(201,79,94,0.05)]",
                  !inTerm && "opacity-45",
                  d === s.today && "bg-[rgba(61,138,219,0.07)]",
                )}
              >
                <div className="mb-1 flex items-baseline gap-1.5">
                  <span
                    className={cn(
                      "num text-[11px]",
                      d === s.today ? "font-semibold text-[var(--info)]" : "text-muted",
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
                    className="num mb-1 truncate rounded-[2px] bg-[rgba(201,79,94,0.14)] px-1 py-0.5 text-[9px] text-[var(--danger)]"
                    title={title}
                  >
                    {title}
                  </p>
                ))}

                {dayMeetings.map((m) => (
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

                {dayTasks.map((t) => {
                  const c = t.courseId ? s.courseById.get(t.courseId) : undefined;
                  return (
                    <p
                      key={t.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDraft({ task: t });
                      }}
                      className="mt-0.5 cursor-pointer truncate rounded-[2px] px-1 py-0.5 text-[9.5px] hover:brightness-125"
                      style={{
                        background: c
                          ? `color-mix(in srgb, ${ACCENT_VAR[c.accent]} 18%, transparent)`
                          : "var(--track)",
                      }}
                      title={t.title}
                    >
                      due · {t.title}
                    </p>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <TaskEditor
        draft={draft}
        onClose={() => setDraft(null)}
        courses={s.courses}
        labels={s.labels}
        semesterId={s.semester.id}
        allTasks={s.tasks}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Chip color="var(--danger)">no classes / closure</Chip>
        <p className="text-faint text-[11px]">
          Click any day to add a task due then. Class occurrences stop generating during
          reading week, on holidays, and after the last day of classes.
        </p>
      </div>
    </div>
  );
}

function shift(date: ISODate, n: number): ISODate {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}
function shiftMonth(date: ISODate, n: number): ISODate {
  const d = new Date(`${date}T12:00:00`);
  d.setMonth(d.getMonth() + n);
  return toISODate(d);
}
function monthStart(date: ISODate): ISODate {
  return `${date.slice(0, 7)}-01`;
}
function monthEnd(date: ISODate): ISODate {
  const d = new Date(`${date.slice(0, 7)}-01T12:00:00`);
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return toISODate(d);
}
