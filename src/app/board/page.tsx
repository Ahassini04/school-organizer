"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useDroppable, useDraggable } from "@dnd-kit/core";
import { useSemester } from "@/hooks/use-semester";
import { usePut } from "@/hooks/use-data";
import { TaskEditor, type TaskDraft } from "@/components/editors/task-editor";
import { AddButton } from "@/components/ui/form";
import { Chip, Dot, SectionLabel } from "@/components/ui/bits";
import { ACCENT_VAR, STATUS_LABEL, STATUS_ORDER, cn, hours, urgency } from "@/lib/ui";
import { daysUntil, toISODate } from "@/lib/calendar/time";
import type { Task, TaskStatus } from "@/lib/types";

export default function BoardPage() {
  const s = useSemester();
  const putTask = usePut("tasks");
  const [dragging, setDragging] = useState<Task | null>(null);
  const [courseFilter, setCourseFilter] = useState<string | null>(null);
  const [draft, setDraft] = useState<TaskDraft | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );

  const visible = useMemo(
    () => (courseFilter ? s.tasks.filter((t) => t.courseId === courseFilter) : s.tasks),
    [s.tasks, courseFilter],
  );

  const columns = useMemo(() => {
    const map = new Map<TaskStatus, Task[]>();
    for (const st of STATUS_ORDER) map.set(st, []);
    for (const t of visible) map.get(t.status)?.push(t);
    for (const list of map.values()) list.sort((a, b) => a.position - b.position);
    return map;
  }, [visible]);

  if (s.loading) return <p className="label">Loading…</p>;

  function onDragStart(e: DragStartEvent) {
    setDragging(s.tasks.find((t) => t.id === e.active.id) ?? null);
  }

  function onDragEnd(e: DragEndEvent) {
    setDragging(null);
    const status = e.over?.id as TaskStatus | undefined;
    const task = s.tasks.find((t) => t.id === e.active.id);
    if (!status || !task || task.status === status) return;
    putTask.mutate({
      ...task,
      status,
      completedAt: status === "done" ? new Date().toISOString() : undefined,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[26px] font-semibold tracking-tight">Board</h1>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setCourseFilter(null)}
            className={cn(
              "num rounded-full border px-2.5 py-1 text-[11px] transition-colors",
              courseFilter === null
                ? "border-line-strong text-ink"
                : "border-line text-muted hover:text-ink-dim",
            )}
          >
            All
          </button>
          {s.courses.map((c) => (
            <button
              key={c.id}
              onClick={() => setCourseFilter(courseFilter === c.id ? null : c.id)}
              className={cn(
                "num flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                courseFilter === c.id
                  ? "text-ink"
                  : "border-line text-muted hover:text-ink-dim",
              )}
              style={
                courseFilter === c.id ? { borderColor: ACCENT_VAR[c.accent] } : undefined
              }
            >
              <Dot color={ACCENT_VAR[c.accent]} />
              {c.code}
            </button>
          ))}
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      >
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
          {STATUS_ORDER.map((status) => (
            <Column
              key={status}
              status={status}
              tasks={columns.get(status) ?? []}
              semester={s}
              onAdd={() =>
                setDraft({ defaults: { status, courseId: courseFilter ?? undefined } })
              }
              onEdit={(t) => setDraft({ task: t })}
            />
          ))}
        </div>
        <DragOverlay
          dropAnimation={{ duration: 180, easing: "cubic-bezier(.2,.8,.3,1)" }}
        >
          {dragging ? (
            <div className="scale-[1.02] rotate-[-1.5deg]">
              <Card task={dragging} semester={s} overlay />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <TaskEditor
        draft={draft}
        onClose={() => setDraft(null)}
        courses={s.courses}
        labels={s.labels}
        semesterId={s.semester.id}
        allTasks={s.tasks}
      />
    </div>
  );
}

type Sem = ReturnType<typeof useSemester>;

function Column({
  status,
  tasks,
  semester,
  onAdd,
  onEdit,
}: {
  status: TaskStatus;
  tasks: Task[];
  semester: Sem;
  onAdd: () => void;
  onEdit: (t: Task) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const estimate = tasks.reduce((n, t) => n + (t.estimatedMinutes ?? 0), 0);

  return (
    <section
      ref={setNodeRef}
      className={cn(
        "flex min-h-[220px] flex-col gap-2 rounded-[6px] border p-2.5 transition-colors",
        isOver
          ? "border-[var(--info)] bg-[rgba(61,138,219,0.06)]"
          : "border-line bg-sunken",
      )}
    >
      <SectionLabel
        right={
          <span className="num text-faint text-[10px]">
            {tasks.length}
            {estimate > 0 && ` · ${hours(estimate)}`}
          </span>
        }
      >
        {STATUS_LABEL[status]}
      </SectionLabel>
      <div className="flex flex-col gap-2">
        {tasks.map((t) => (
          <Card key={t.id} task={t} semester={semester} onEdit={onEdit} />
        ))}
        <AddButton onClick={onAdd}>task</AddButton>
      </div>
    </section>
  );
}

function Card({
  task,
  semester,
  overlay,
  onEdit,
}: {
  task: Task;
  semester: Sem;
  overlay?: boolean;
  onEdit?: (t: Task) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
    disabled: overlay,
  });
  const course = task.courseId ? semester.courseById.get(task.courseId) : undefined;
  const color = course ? ACCENT_VAR[course.accent] : "var(--faint)";
  const d = task.dueAt
    ? daysUntil(toISODate(new Date(task.dueAt)), semester.today)
    : null;
  const u = urgency(d);
  const done = task.status === "done";

  return (
    <article
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onEdit?.(task)}
      title="Click to edit · drag to move"
      className={cn(
        "border-line bg-panel-raised cursor-grab touch-none rounded-[4px] border p-2.5 text-left transition-shadow",
        "focus-visible:outline-2 focus-visible:outline-[var(--info)]",
        isDragging && !overlay && "opacity-30",
        overlay && "border-line-strong shadow-[0_18px_36px_-14px_rgba(0,0,0,0.8)]",
      )}
      style={{ borderLeft: `2px solid ${color}` }}
    >
      <p className={cn("text-[12.5px] leading-snug", done && "text-faint line-through")}>
        {task.title}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {course && <Chip color={color}>{course.code}</Chip>}
        {task.estimatedMinutes ? (
          <span className="num text-faint text-[10px]">
            {hours(task.estimatedMinutes)}
          </span>
        ) : null}
        {task.dueAt && !done && (
          <span
            className="num ml-auto text-[10px]"
            style={{ color: `var(--${u.tone === "none" ? "muted" : u.tone})` }}
          >
            {u.text}
          </span>
        )}
      </div>
    </article>
  );
}
