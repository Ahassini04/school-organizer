"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button, Field, Input, Row, Select, TextArea } from "@/components/ui/form";
import { usePut, useRemove } from "@/hooks/use-data";
import { newId, positionAfter } from "@/lib/id";
import { PRIORITY_LABEL, STATUS_LABEL, STATUS_ORDER } from "@/lib/ui";
import { atTime, toISODate } from "@/lib/calendar/time";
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
  const removeTask = useRemove("tasks");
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
  const [estimate, setEstimate] = useState(
    t?.estimatedMinutes ? String(t.estimatedMinutes / 60) : "",
  );
  const [labelIds, setLabelIds] = useState<string[]>(t?.labelIds ?? []);

  function save() {
    if (!title.trim()) return;
    const hours = Number(estimate);
    const next: Task = {
      id: editing?.id ?? newId("task"),
      semesterId,
      courseId: courseId || undefined,
      title: title.trim(),
      notes: notes.trim() || undefined,
      status,
      priority,
      startAt: start ? atTime(start, "09:00").toISOString() : undefined,
      dueAt: due ? atTime(due, "23:59").toISOString() : undefined,
      estimatedMinutes:
        Number.isFinite(hours) && hours > 0 ? Math.round(hours * 60) : undefined,
      actualMinutes: editing?.actualMinutes ?? 0,
      labelIds,
      position: editing?.position ?? positionAfter(allTasks.map((t) => t.position)),
      completedAt:
        status === "done"
          ? (editing?.completedAt ?? new Date().toISOString())
          : undefined,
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
        start && due && start > due ? "Start is after the due date." : undefined
      }
      footer={
        <>
          {editing && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => {
                removeTask.mutate(editing.id);
                onClose();
              }}
            >
              Delete
            </Button>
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
        <Field label="Start" hint="Sets the left edge on the timeline">
          <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="Due">
          <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </Field>
      </Row>

      <Row>
        <Field label="Estimate (hours)">
          <Input
            type="number"
            min={0}
            step={0.5}
            value={estimate}
            placeholder="—"
            onChange={(e) => setEstimate(e.target.value)}
          />
        </Field>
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
      </Row>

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
                className={`num rounded-full border px-2.5 py-1 text-[10.5px] transition-colors ${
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
