"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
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
import { Dot, Meter, SectionLabel } from "@/components/ui/bits";
import { ACCENT_VAR, STATUS_LABEL, STATUS_ORDER, byDueDate, byStartDate, cn, urgency } from "@/lib/ui";
import { describeWindow, taskWindow } from "@/lib/calendar/spans";
import { daysUntil, fmt, toISODate } from "@/lib/calendar/time";
import type { Task, TaskStatus } from "@/lib/types";

/** How many cards a column shows before you ask for more. */
const PAGE = 6;

/**
 * One spring for every card movement on this page, so a card that flies
 * between columns and the cards that close the gap behind it are visibly the
 * same motion. Stiff and well damped: a board that settles slowly reads as
 * laggy rather than as smooth.
 */
const SPRING = { type: "spring", stiffness: 620, damping: 46, mass: 0.7 } as const;

export default function BoardPage() {
  const s = useSemester();
  const putTask = usePut("tasks");
  const [dragging, setDragging] = useState<Task | null>(null);
  const [courseFilter, setCourseFilter] = useState<string | null>(null);
  const [draft, setDraft] = useState<TaskDraft | null>(null);
  // A new task sorts to the end of its column, which on a paged column puts it
  // past the fold — you would click "+ task", save, and watch nothing happen
  // but the count tick up. The column you added to opens fully instead.
  const [addedTo, setAddedTo] = useState<TaskStatus | null>(null);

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
    // To do runs by when you should start; everything already underway runs
    // by deadline. `position` still breaks ties, so undated work keeps
    // whatever order you dragged it into rather than shuffling.
    for (const [status, list] of map) {
      const order = status === "todo" ? byStartDate : byDueDate;
      list.sort((a, b) => order(a, b) || a.position - b.position);
    }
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
        <h1 className="text-h2 font-semibold tracking-tight">Board</h1>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setCourseFilter(null)}
            className={cn(
              "num text-meta rounded-full border px-2.5 py-1 transition-colors",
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
                "num text-meta flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-colors",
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
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {STATUS_ORDER.map((status) => (
            <Column
              key={status}
              status={status}
              tasks={columns.get(status) ?? []}
              semester={s}
              draggingId={dragging?.id ?? null}
              showAll={addedTo === status}
              onAdd={() => {
                setAddedTo(status);
                setDraft({ defaults: { status, courseId: courseFilter ?? undefined } });
              }}
              onEdit={(t) => setDraft({ task: t })}
            />
          ))}
        </div>
        {/*
          No drop animation. dnd-kit's default flies the overlay back to where
          the *original* node still is — the old column — and only then does
          the card appear in its new one, which is the double-move that read as
          broken. Cutting the overlay instantly hands the whole movement to the
          shared layout animation on the card itself, so it travels once.
        */}
        <DragOverlay dropAnimation={null}>
          {dragging ? (
            <div className="scale-[1.03] rotate-[-1.5deg]">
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
  draggingId,
  showAll,
  onAdd,
  onEdit,
}: {
  status: TaskStatus;
  tasks: Task[];
  semester: Sem;
  draggingId: string | null;
  showAll: boolean;
  onAdd: () => void;
  onEdit: (t: Task) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const [limit, setLimit] = useState(PAGE);

  // Done runs to dozens of rows by December and nothing below the fold there
  // is worth scrolling past, so every column pages rather than rendering the
  // whole term at once.
  const shown = showAll ? tasks : tasks.slice(0, limit);
  const rest = tasks.length - shown.length;

  return (
    <section
      ref={setNodeRef}
      className={cn(
        "panel flex min-h-[220px] flex-col gap-2 p-3 transition-colors",
        isOver && "!border-[var(--info)] !bg-[rgba(61,138,219,0.14)]",
      )}
    >
      <SectionLabel
        right={<span className="num text-faint text-micro">{tasks.length}</span>}
      >
        {STATUS_LABEL[status]}
      </SectionLabel>
      <div className="flex flex-col gap-2">
        {shown.map((t) => (
          <Card
            key={t.id}
            task={t}
            semester={semester}
            dragging={draggingId === t.id}
            onEdit={onEdit}
          />
        ))}

        {rest > 0 && (
          <button
            onClick={() => setLimit((n) => n + PAGE)}
            className="num text-muted text-micro hover:text-ink border-line hover:border-line-strong rounded-sm border border-dashed py-1.5 transition-colors"
          >
            {rest} more
          </button>
        )}
        {limit > PAGE && (
          <button
            onClick={() => setLimit(PAGE)}
            className="num text-faint text-micro hover:text-ink py-0.5 transition-colors"
          >
            show less
          </button>
        )}

        <AddButton onClick={onAdd}>task</AddButton>
      </div>
    </section>
  );
}

function Card({
  task,
  semester,
  overlay,
  dragging,
  onEdit,
}: {
  task: Task;
  semester: Sem;
  overlay?: boolean;
  dragging?: boolean;
  onEdit?: (t: Task) => void;
}) {
  const { attributes, listeners, setNodeRef } = useDraggable({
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
  const tone = u.tone === "none" ? "muted" : u.tone;
  // A board column has no date axis to draw a window along, so the card says
  // it instead: the run of days it covers, and where today sits inside it.
  // Without this a week-long essay and an evening's reading are the same card.
  const workWindow = done ? null : taskWindow(task);
  const progress = workWindow ? describeWindow(workWindow, semester.today) : null;

  const body = (
    <>
      {/* Dot, title, then a quiet meta line — the same shape as the Next-up
          list. The course accent used to be a straight bar pinned to the left
          edge, which collided with the corner radius and read as a mistake;
          a dot carries the same colour without fighting the geometry, and
          matching the list means the two places you scan for work look alike. */}
      <div className="flex items-start gap-2.5">
        {/* A box exactly one line tall, so the dot centres on the *first* line
            of the title whether it wraps or not. `margin-top` on the inline
            span it used to be did nothing at all. */}
        <span className="flex h-[22px] shrink-0 items-center">
          <Dot color={color} />
        </span>
        <p
          className={cn(
            "text-body min-w-0 flex-1 leading-snug font-medium",
            done && "text-faint font-normal line-through",
          )}
        >
          {task.title}
        </p>
      </div>
      {(course || (task.dueAt && !done) || (task.priority === "high" && !done)) && (
        <div className="mt-1.5 flex items-center gap-2 pl-[18px]">
          {course && <span className="num text-faint text-micro">{course.code}</span>}
          {task.priority === "high" && !done && (
            <span className="num text-warn text-micro">high</span>
          )}
          {task.dueAt && !done && (
            <span className="num text-micro ml-auto" style={{ color: `var(--${tone})` }}>
              {u.text}
            </span>
          )}
        </div>
      )}
      {workWindow && progress && (
        <div className="mt-2 flex flex-col gap-1 pl-[18px]">
          <div className="flex items-baseline gap-2 whitespace-nowrap">
            <span className="num text-faint text-micro truncate">
              {fmt.dayMonth(workWindow.start)} → {fmt.dayMonth(workWindow.end)}
            </span>
            <span
              className="num text-micro ml-auto shrink-0"
              style={{ color: `var(--${tone})` }}
            >
              {progress.text}
            </span>
          </div>
          {/* The same hairline meter the term progress uses — the calendar's
              bar reduced to the one thing a card has room for. Only once the
              window has opened: an empty track on every card ahead of its
              start is a rule drawn to say nothing. */}
          {progress.progress > 0 && (
            <Meter value={progress.progress} color={`var(--${tone})`} height={2} />
          )}
        </div>
      )}
    </>
  );

  if (overlay) {
    return (
      <article
        className="card !border-line-strong cursor-grabbing p-3 text-left shadow-[0_24px_48px_-16px_rgba(0,0,0,0.8)] transition-none"
        title={task.title}
      >
        {body}
      </article>
    );
  }

  return (
    <motion.article
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      // Shared across columns, so when the status changes this same element
      // travels from its old slot to its new one instead of vanishing and
      // reappearing. The cards left behind close the gap on the same spring.
      //
      // Deliberately not wrapped in AnimatePresence: an exit animation keeps
      // the old node alive while the new one mounts, and two live nodes with
      // one layoutId is undefined behaviour that shows up as a ghost card.
      layoutId={task.id}
      layout
      transition={SPRING}
      onClick={() => onEdit?.(task)}
      title="Click to edit · drag to move"
      className={cn(
        "card cursor-grab touch-none p-3 text-left",
        "focus-visible:outline-2 focus-visible:outline-[var(--info)]",
        dragging && "opacity-30",
      )}
    >
      {body}
    </motion.article>
  );
}
