"use client";

import { useMemo, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button, Field, Input, Row, Select, TextArea } from "@/components/ui/form";
import { usePut, usePutMany, useRemove, useRemoveMany } from "@/hooks/use-data";
import { useSemester } from "@/hooks/use-semester";
import { newId, positionAfter } from "@/lib/id";
import { PRIORITY_LABEL, STATUS_LABEL, STATUS_ORDER } from "@/lib/ui";
import { addDaysISO, atTime, daysUntil, toISODate } from "@/lib/calendar/time";
import {
  REPEAT_OPTIONS,
  describeRepeat,
  planRepeat,
  type RepeatFreq,
} from "@/lib/calendar/repeat";
import type { Course, Label, Priority, Task, TaskStatus } from "@/lib/types";

export interface TaskDraft {
  task?: Task;
  defaults?: Partial<Task>;
}

interface TaskEditorProps {
  draft: TaskDraft | null;
  onClose: () => void;
  courses: Course[];
  labels: Label[];
  semesterId: string;
  allTasks: Task[];
}

/**
 * Keyed on the entity so opening a different task remounts the form with
 * fresh initial state, rather than syncing props into state via an effect.
 */
export function TaskEditor(props: TaskEditorProps) {
  if (!props.draft) return null;
  const key = props.draft.task?.id ?? `new-${props.draft.defaults?.status ?? ""}`;
  return <TaskForm key={key} {...props} draft={props.draft} />;
}

function TaskForm({
  draft,
  onClose,
  courses,
  labels,
  semesterId,
  allTasks,
}: TaskEditorProps & { draft: TaskDraft }) {
  const putTask = usePut("tasks");
  const putTasks = usePutMany("tasks");
  const removeTask = useRemove("tasks");
  const removeTasks = useRemoveMany("tasks");
  const { closedDays } = useSemester();
  const editing = draft?.task;

  const t = draft.task;
  const d = draft.defaults ?? {};
  const iso = (v?: string) => (v ? toISODate(new Date(v)) : "");

  const [title, setTitle] = useState(t?.title ?? "");
  const [notes, setNotes] = useState(t?.notes ?? "");
  const [courseId, setCourseId] = useState(t?.courseId ?? d.courseId ?? "");
  const [status, setStatus] = useState<TaskStatus>(t?.status ?? d.status ?? "todo");
  const [priority, setPriority] = useState<Priority>(t?.priority ?? "medium");
  const [start, setStart] = useState(iso(t?.startAt ?? d.startAt));
  const [due, setDue] = useState(iso(t?.dueAt ?? d.dueAt));
  const [labelIds, setLabelIds] = useState<string[]>(t?.labelIds ?? []);
  const [freq, setFreq] = useState<RepeatFreq>("none");
  const [until, setUntil] = useState("");

  /**
   * Repeating is offered on creation only. Turning it on while editing would
   * have to mean either "copy this one forward" or "reschedule the series",
   * and a control that could plausibly mean either is a control that will
   * eventually do the wrong one silently.
   */
  const repeats = !editing && freq !== "none" && Boolean(due) && Boolean(until);
  const plan = useMemo(
    () =>
      repeats
        ? planRepeat({ first: due, until, freq, skip: closedDays })
        : { dates: due ? [due] : [], skipped: [], capped: false },
    [repeats, due, until, freq, closedDays],
  );
  const series = editing?.seriesId
    ? allTasks.filter((x) => x.seriesId === editing.seriesId)
    : [];

  function save() {
    if (!title.trim()) return;
    const base = {
      semesterId,
      courseId: courseId || undefined,
      title: title.trim(),
      notes: notes.trim() || undefined,
      status,
      priority,
      actualMinutes: editing?.actualMinutes ?? 0,
      labelIds,
      completedAt:
        status === "done"
          ? (editing?.completedAt ?? new Date().toISOString())
          : undefined,
    };

    if (plan.dates.length > 1) {
      // The working window travels with each copy: a task you start three days
      // before it is due keeps that three-day run every week.
      const lead = start && due ? daysUntil(due, start) : null;
      const first = positionAfter(allTasks.map((x) => x.position));
      const seriesId = newId("series");
      putTasks.mutate(
        plan.dates.map((date, i) => ({
          ...base,
          id: newId("task"),
          seriesId,
          startAt:
            lead === null
              ? undefined
              : atTime(addDaysISO(date, -lead), "09:00").toISOString(),
          dueAt: atTime(date, "23:59").toISOString(),
          position: first + i * 1000,
        })),
      );
      onClose();
      return;
    }

    const next: Task = {
      ...base,
      id: editing?.id ?? newId("task"),
      seriesId: editing?.seriesId,
      startAt: start ? atTime(start, "09:00").toISOString() : undefined,
      dueAt: due ? atTime(due, "23:59").toISOString() : undefined,
      position: editing?.position ?? positionAfter(allTasks.map((t) => t.position)),
    };
    putTask.mutate(next);
    onClose();
  }

  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      title={editing ? "Edit task" : "New task"}
      description={
        start && due && start > due
          ? "Start is after the due date."
          : describeRepeat(plan, "task")
      }
      footer={
        <>
          {/* Kept together on the left: a button that deletes seven rows must
              not end up sitting next to Cancel. */}
          {editing && (
            <div className="mr-auto flex gap-2">
              <Button
                variant="danger"
                onClick={() => {
                  removeTask.mutate(editing.id);
                  onClose();
                }}
              >
                Delete
              </Button>
              {series.length > 1 && (
                <Button
                  variant="danger"
                  onClick={() => {
                    removeTasks.mutate(series.map((x) => x.id));
                    onClose();
                  }}
                >
                  Delete all {series.length}
                </Button>
              )}
            </div>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!title.trim()}>
            {editing ? "Save" : "Add task"}
          </Button>
        </>
      }
    >
      <Field label="Title">
        <Input
          autoFocus
          value={title}
          placeholder="e.g. A3 — Code generation"
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
        />
      </Field>

      <Row>
        <Field label="Course">
          <Select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            options={[
              { value: "", label: "None" },
              ...courses.map((c) => ({ value: c.id, label: c.code })),
            ]}
          />
        </Field>
        <Field label="Status">
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value as TaskStatus)}
            options={STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
          />
        </Field>
      </Row>

      <Row>
        <Field label="Start" hint="When you plan to begin">
          <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="Due">
          <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </Field>
      </Row>

      {editing ? (
        series.length > 1 && (
          <p className="text-faint text-micro">
            One of {series.length} repeats. Editing changes only this one.
          </p>
        )
      ) : (
        <Row>
          <Field
            label="Repeats"
            hint={due ? undefined : "Needs a due date — that is the first one"}
          >
            <Select
              value={freq}
              disabled={!due}
              onChange={(e) => setFreq(e.target.value as RepeatFreq)}
              options={REPEAT_OPTIONS}
            />
          </Field>
          {freq !== "none" && (
            <Field label="Repeat until" hint="Reading week is skipped">
              <Input
                type="date"
                value={until}
                min={due}
                onChange={(e) => setUntil(e.target.value)}
              />
            </Field>
          )}
        </Row>
      )}

      <Field label="Priority">
        <Select
          value={priority}
          onChange={(e) => setPriority(e.target.value as Priority)}
          options={(["low", "medium", "high"] as Priority[]).map((p) => ({
            value: p,
            label: PRIORITY_LABEL[p],
          }))}
        />
      </Field>

      <Field label="Labels">
        <div className="flex flex-wrap gap-1.5">
          {labels.map((l) => {
            const on = labelIds.includes(l.id);
            return (
              <button
                key={l.id}
                type="button"
                onClick={() =>
                  setLabelIds((prev) =>
                    prev.includes(l.id)
                      ? prev.filter((x) => x !== l.id)
                      : [...prev, l.id],
                  )
                }
                className={`num text-micro rounded-full border px-2.5 py-1 transition-colors ${
                  on
                    ? "text-ink border-[var(--info)]"
                    : "border-line text-muted hover:text-ink-dim"
                }`}
              >
                {l.name}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="Notes">
        <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
    </Dialog>
  );
}
