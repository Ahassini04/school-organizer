"use client";

import { useMemo, useState } from "react";
import { useSemester } from "@/hooks/use-semester";
import { usePut } from "@/hooks/use-data";
import { Chip, Dot, Empty } from "@/components/ui/bits";
import { AddButton } from "@/components/ui/form";
import { TaskEditor, type TaskDraft } from "@/components/editors/task-editor";
import { ACCENT_VAR, cn, hours } from "@/lib/ui";
import {
  atTime,
  dayOfWeek,
  eachDay,
  fmt,
  toISODate,
  weekBounds,
} from "@/lib/calendar/time";
import type { ISODate, Task } from "@/lib/types";

const WEEK_OPTIONS = [2, 3, 4] as const;
/** Above this many planned minutes in one day, the load strip warns. */
const OVERSUBSCRIBED = 240;

export default function TimelinePage() {
  const s = useSemester();
  const putTask = usePut("tasks");
  const [weeks, setWeeks] = useState<number>(2);
  const [offset, setOffset] = useState(0);
  const [preview, setPreview] = useState<{
    id: string;
    startIdx: number;
    endIdx: number;
  } | null>(null);
  const [draft, setDraft] = useState<TaskDraft | null>(null);
  const [showDone, setShowDone] = useState(false);
  // Distinguishes a click (open the editor) from a drag (reschedule).

  // Anchor on the nearest scheduled work rather than an empty week.
  // Open on the work the view will actually show. Anchoring on any scheduled
  // task landed the default view on a fortnight whose only bars were finished,
  // and the "done" filter then emptied it.
  const anchor = useMemo(() => {
    const scheduled = s.tasks
      .filter((t) => (t.startAt || t.dueAt) && (showDone || t.status !== "done"))
      .map((t) => toISODate(new Date((t.startAt ?? t.dueAt)!)))
      .sort();
    const future = scheduled.find((d) => d >= s.today);
    return weekBounds(future ?? scheduled[0] ?? s.today).start;
  }, [s.tasks, s.today, showDone]);

  const range = useMemo(() => {
    const start = shiftDays(anchor, offset * 7);
    const days = eachDay(start, shiftDays(start, weeks * 7 - 1));
    return { start, days };
  }, [anchor, offset, weeks]);

  const bars = useMemo(() => {
    const first = range.days[0];
    const last = range.days[range.days.length - 1];
    return s.tasks
      .filter((t) => t.startAt || t.dueAt)
      .map((t) => {
        const startDate = toISODate(new Date((t.startAt ?? t.dueAt)!));
        const endDate = toISODate(new Date((t.dueAt ?? t.startAt)!));
        return { task: t, startDate, endDate };
      })
      .filter((b) => b.endDate >= first && b.startDate <= last)
      .map((b) => ({
        ...b,
        startIdx: Math.max(range.days.indexOf(b.startDate), 0),
        endIdx:
          b.endDate > last
            ? range.days.length - 1
            : Math.max(range.days.indexOf(b.endDate), 0),
      }))
      .sort((a, b) => a.startIdx - b.startIdx);
  }, [s.tasks, range]);

  // Estimated minutes spread evenly across each task's span, summed per day.
  const load = useMemo(() => {
    const totals = new Array(range.days.length).fill(0);
    for (const b of bars) {
      if (b.task.status === "done") continue;
      const span = b.endIdx - b.startIdx + 1;
      const per = (b.task.estimatedMinutes ?? 0) / span;
      for (let i = b.startIdx; i <= b.endIdx; i++) totals[i] += per;
    }
    return totals;
  }, [bars, range.days.length]);

  // Scale to the actual peak, not to the 4h threshold: anchoring to a fixed
  // ceiling flattened a light fortnight into invisible slivers. The threshold
  // is drawn as a reference line instead, so the absolute reading survives.
  const visibleBars = showDone ? bars : bars.filter((b) => b.task.status !== "done");

  const peakLoad = Math.max(0, ...load);
  const maxLoad = Math.max(peakLoad * 1.15, 60);

  if (s.loading) return <p className="label">Loading…</p>;

  function beginDrag(
    e: React.PointerEvent,
    bar: { task: Task; startIdx: number; endIdx: number },
    mode: "move" | "start" | "end",
  ) {
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    const originX = e.clientX;
    // Whether the pointer actually travelled, so a click still opens the
    // editor. It lives for one drag, so it is a closure variable rather than
    // a ref — a ref here also read as a render-time access to the linter.
    let moved = false;
    // Measure the day grid this bar actually sits in, found from the event
    // target. Reading a ref here is the same value but makes the drag look
    // like a render-time ref access, which it is not.
    const grid = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-daygrid]");
    const w = grid ? grid.getBoundingClientRect().width / range.days.length : 1;
    const base = { startIdx: bar.startIdx, endIdx: bar.endIdx };
    const last = range.days.length - 1;

    const move = (ev: PointerEvent) => {
      if (Math.abs(ev.clientX - originX) > 3) moved = true;
      const delta = Math.round((ev.clientX - originX) / w);
      let { startIdx, endIdx } = base;
      if (mode === "move") {
        const span = endIdx - startIdx;
        startIdx = clamp(base.startIdx + delta, 0, last - span);
        endIdx = startIdx + span;
      } else if (mode === "start") {
        startIdx = clamp(base.startIdx + delta, 0, base.endIdx);
      } else {
        endIdx = clamp(base.endIdx + delta, base.startIdx, last);
      }
      setPreview({ id: bar.task.id, startIdx, endIdx });
    };

    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      if (!moved) {
        setPreview(null);
        setDraft({ task: bar.task });
        return;
      }
      setPreview((p) => {
        if (p && p.id === bar.task.id) commit(bar.task, p.startIdx, p.endIdx);
        return null;
      });
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function commit(task: Task, startIdx: number, endIdx: number) {
    const startDate = range.days[startIdx];
    const endDate = range.days[endIdx];
    putTask.mutate({
      ...task,
      startAt: atTime(startDate, "09:00").toISOString(),
      dueAt: atTime(endDate, "23:59").toISOString(),
    });
  }

  const cols = `repeat(${range.days.length}, minmax(0, 1fr))`;

  /**
   * One swimlane per course, so a course code is named once rather than
   * repeated in the gutter beside every bar. Tasks with no course fall into a
   * final unassigned lane rather than being dropped.
   */
  const lanes = [
    ...s.courses.map((c) => ({
      key: c.id,
      label: c.code,
      color: ACCENT_VAR[c.accent],
      bars: visibleBars.filter((b) => b.task.courseId === c.id),
    })),
    {
      key: "none",
      label: "No course",
      color: "var(--muted)",
      bars: visibleBars.filter(
        (b) => !b.task.courseId || !s.courseById.has(b.task.courseId),
      ),
    },
  ].filter((lane) => lane.bars.length > 0);

  /** The months the visible range spans, for the header strip. */
  const months = range.days.reduce<{ label: string; span: number }[]>((acc, d) => {
    const label = fmt.monthShort(d);
    const last = acc[acc.length - 1];
    if (last && last.label === label) last.span += 1;
    else acc.push({ label, span: 1 });
    return acc;
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">Timeline</h1>
          <p className="num text-muted mt-1.5 text-[11px]">
            Drag to move · pull an edge to reschedule · click to edit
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
          <button
            onClick={() => setShowDone((v) => !v)}
            className={cn("nav-btn", showDone && "!text-ink !border-line-strong")}
            aria-pressed={showDone}
          >
            done
          </button>
          <span className="bg-line mx-1 h-4 w-px" />
          {WEEK_OPTIONS.map((w) => (
            <button
              key={w}
              onClick={() => setWeeks(w)}
              className={cn("nav-btn", weeks === w && "!text-ink !border-line-strong")}
            >
              {w}w
            </button>
          ))}
        </div>
      </div>

      <div className="panel overflow-x-auto p-3">
        <div className="min-w-[680px]">
          {/* ---- month strip: at 4w the day numbers alone lose the month ---- */}
          <div className="grid" style={{ gridTemplateColumns: "150px 1fr" }}>
            <div />
            <div className="grid" style={{ gridTemplateColumns: cols }}>
              {months.map((m, i) => (
                <div
                  key={`${m.label}-${i}`}
                  className="label border-line border-b pb-1"
                  style={{ gridColumn: `span ${m.span}` }}
                >
                  {m.label}
                </div>
              ))}
            </div>
          </div>

          {/* ---- day header ---- */}
          <div className="mt-1 grid" style={{ gridTemplateColumns: "150px 1fr" }}>
            <div />
            <div className="grid" style={{ gridTemplateColumns: cols }}>
              {range.days.map((d) => {
                const closed = s.closedDays.has(d);
                const isToday = d === s.today;
                return (
                  <div key={d} className="pb-2 text-center">
                    <p className="num text-faint text-[9px]">{fmt.dayLetter(d)}</p>
                    <p
                      className={cn(
                        "num text-[11px]",
                        isToday ? "font-semibold text-[var(--info)]" : "text-ink-dim",
                        closed && "text-faint",
                      )}
                    >
                      {fmt.dayNum(d)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ---- bars ---- */}
          <div className="relative">
            {/* shaded closures behind everything */}
            <div
              className="pointer-events-none absolute inset-0 grid"
              style={{ gridTemplateColumns: "150px 1fr", zIndex: 0 }}
              aria-hidden="true"
            >
              <div />
              <div className="grid" style={{ gridTemplateColumns: cols }}>
                {range.days.map((d) => {
                  const closed = s.closedDays.has(d);
                  const weekend = [0, 6].includes(dayOfWeek(d));
                  return (
                    <div
                      key={d}
                      className={cn(
                        closed
                          ? "bg-[rgba(201,79,94,0.07)]"
                          : weekend
                            ? "bg-[rgba(255,255,255,0.02)]"
                            : "",
                        d === s.today && "border-x border-[rgba(61,138,219,0.35)]",
                      )}
                    />
                  );
                })}
              </div>
            </div>

            <div className="relative flex flex-col py-1" style={{ zIndex: 1 }}>
              {lanes.length === 0 ? (
                <Empty>
                  {showDone
                    ? "No scheduled work in this range."
                    : "No outstanding work in this range."}
                </Empty>
              ) : (
                lanes.map((lane) => (
                  <div key={lane.key} className="mb-1.5 last:mb-0">
                    {/* Lane header: the course is named once, not once per bar. */}
                    <div
                      className="grid items-center"
                      style={{ gridTemplateColumns: "150px 1fr" }}
                    >
                      <div className="flex items-center gap-2 pr-3">
                        <Dot color={lane.color} />
                        <span className="num text-[10.5px]" style={{ color: lane.color }}>
                          {lane.label}
                        </span>
                        <span className="num text-faint text-[10px]">
                          {lane.bars.length}
                        </span>
                      </div>
                      <div className="bg-line h-px" />
                    </div>

                    {lane.bars.map((b) => {
                      const p = preview?.id === b.task.id ? preview : null;
                      const startIdx = p?.startIdx ?? b.startIdx;
                      const endIdx = p?.endIdx ?? b.endIdx;
                      const spanDays = endIdx - startIdx + 1;
                      const done = b.task.status === "done";
                      const crossesBreak = range.days
                        .slice(startIdx, endIdx + 1)
                        .some((d) => s.closedDays.has(d));
                      return (
                        <div
                          key={b.task.id}
                          className="mt-1 grid items-center"
                          style={{ gridTemplateColumns: "150px 1fr" }}
                        >
                          <span
                            className={cn(
                              "truncate pr-3 pl-4 text-[10.5px]",
                              done ? "text-faint line-through" : "text-muted",
                            )}
                            title={b.task.title}
                          >
                            {b.task.title}
                          </span>
                          <div
                            data-daygrid
                            className="grid"
                            style={{ gridTemplateColumns: cols }}
                          >
                            <div
                              className="group relative flex h-7 cursor-grab items-center gap-2 rounded-[3px] px-2 select-none active:cursor-grabbing"
                              style={{
                                gridColumn: `${startIdx + 1} / span ${spanDays}`,
                                background: lane.color,
                                opacity: done ? 0.4 : 1,
                              }}
                              onPointerDown={(e) =>
                                beginDrag(e, { task: b.task, startIdx, endIdx }, "move")
                              }
                              title={`${b.task.title} — ${spanDays}d${crossesBreak ? " · overlaps a period with no classes" : ""} · drag to move, pull an edge to reschedule, click to edit`}
                            >
                              <span
                                onPointerDown={(e) =>
                                  beginDrag(
                                    e,
                                    { task: b.task, startIdx, endIdx },
                                    "start",
                                  )
                                }
                                className="absolute top-1 bottom-1 left-0.5 w-1.5 cursor-ew-resize rounded-sm bg-[var(--ground)]/45"
                                aria-label="Change start date"
                              />
                              <span className="truncate text-[11px] font-medium text-[var(--ground)]">
                                {b.task.title}
                              </span>
                              <span className="num ml-auto shrink-0 text-[9.5px] text-[var(--ground)]/80">
                                {hours(b.task.estimatedMinutes)} · {spanDays}d
                              </span>
                              <span
                                onPointerDown={(e) =>
                                  beginDrag(e, { task: b.task, startIdx, endIdx }, "end")
                                }
                                className="absolute top-1 right-0.5 bottom-1 w-1.5 cursor-ew-resize rounded-sm bg-[var(--ground)]/45"
                                aria-label="Change due date"
                              />
                            </div>
                            {crossesBreak && (
                              <span className="sr-only">
                                Overlaps a period with no classes
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* ---- daily load ---- */}
          <div
            className="border-line mt-3 grid border-t pt-2"
            style={{ gridTemplateColumns: "150px 1fr" }}
          >
            <span className="label pr-3">
              Daily load
              <span className="num text-faint mt-1 block text-[10px] normal-case">
                {peakLoad > 0
                  ? `peak ${hours(Math.round(peakLoad))}`
                  : "nothing outstanding"}
              </span>
            </span>
            <div
              className="relative grid items-end gap-px"
              style={{ gridTemplateColumns: cols }}
            >
              {OVERSUBSCRIBED <= maxLoad && (
                <div
                  className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[var(--warn)] opacity-40"
                  style={{ bottom: `${(OVERSUBSCRIBED / maxLoad) * 100}%` }}
                  aria-hidden="true"
                />
              )}
              {load.map((mins, i) => {
                const over = mins > OVERSUBSCRIBED;
                return (
                  <div
                    key={range.days[i]}
                    className="border-line flex h-10 items-end border-b"
                    title={`${range.days[i]}: ${hours(Math.round(mins))} planned`}
                  >
                    <div
                      className="w-full rounded-t-[2px]"
                      style={{
                        height: `${Math.max((mins / maxLoad) * 100, mins > 0 ? 6 : 2)}%`,
                        // --track is a meter *background*; using it for the
                        // bar itself made a light day invisible.
                        background: over ? "var(--warn)" : "var(--muted)",
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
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

      <div className="flex flex-wrap items-center gap-4">
        <Chip color="var(--danger)">no classes</Chip>
        <Chip color="var(--warn)">over {hours(OVERSUBSCRIBED)}/day</Chip>
        <p className="text-faint text-[11px]">
          Reading week and closures are shaded, so a span that quietly eats your break is
          visible before you commit to it.
        </p>
      </div>
    </div>
  );
}

function clamp(n: number, lo: number, hi: number) {
  return Math.min(Math.max(n, lo), hi);
}

function shiftDays(date: ISODate, n: number): ISODate {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}
