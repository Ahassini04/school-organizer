"use client";

import { useMemo, useState } from "react";
import { useSemester } from "@/hooks/use-semester";
import { Chip, Dot } from "@/components/ui/bits";
import { AddButton } from "@/components/ui/form";
import { CalendarGrid } from "@/components/calendar-grid";
import { TaskEditor, type TaskDraft } from "@/components/editors/task-editor";
import { addMonthsISO, atTime, fmt } from "@/lib/calendar/time";
import { calendarRange, type CalendarView } from "@/lib/calendar/range";
import { ACCENT_VAR, cn } from "@/lib/ui";

export default function CalendarPage() {
  const s = useSemester();
  const [view, setView] = useState<CalendarView>("week");
  const [offset, setOffset] = useState(0);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState<TaskDraft | null>(null);

  const range = useMemo(
    () => calendarRange(view, offset, s.today),
    [view, offset, s.today],
  );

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
          <h1 className="text-h2 font-semibold tracking-tight">Calendar</h1>
          <p className="num text-muted text-meta mt-1.5">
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
          {(["week", "month"] as CalendarView[]).map((v) => (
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
              "num text-meta flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-opacity",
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

      <CalendarGrid
        range={range}
        hidden={hidden}
        focusMonth={
          view === "month" ? addMonthsISO(s.today, offset).slice(0, 7) : undefined
        }
        onDayClick={(d) =>
          setDraft({ defaults: { dueAt: atTime(d, "23:59").toISOString() } })
        }
        onTaskClick={(task) => setDraft({ task })}
      />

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
        <p className="text-faint text-meta">
          Click any day to add a task due then. Class occurrences stop generating during
          reading week, on holidays, and after the last day of classes.
        </p>
      </div>
    </div>
  );
}
