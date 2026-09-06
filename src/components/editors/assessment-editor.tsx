"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button, Field, Input, Row, Select } from "@/components/ui/form";
import { usePut, useRemove } from "@/hooks/use-data";
import { newId } from "@/lib/id";
import { atTime, toISODate } from "@/lib/calendar/time";
import type { Assessment, AssessmentKind } from "@/lib/types";

const KINDS: AssessmentKind[] = [
  "assignment",
  "midterm",
  "final",
  "quiz",
  "lab",
  "project",
  "participation",
];

interface Props {
  assessment?: Assessment;
  courseId: string;
  open: boolean;
  onClose: () => void;
  totalWeight: number;
}

export function AssessmentEditor(props: Props) {
  if (!props.open) return null;
  return <Form key={props.assessment?.id ?? "new"} {...props} />;
}

function Form({ assessment, courseId, onClose, totalWeight }: Props) {
  const put = usePut("assessments");
  const remove = useRemove("assessments");

  const [title, setTitle] = useState(assessment?.title ?? "");
  const [kind, setKind] = useState<AssessmentKind>(assessment?.kind ?? "assignment");
  const [weight, setWeight] = useState(String(assessment?.weight ?? 10));
  const [earned, setEarned] = useState(
    assessment?.gradeEarned !== undefined ? String(assessment.gradeEarned) : "",
  );
  const [max, setMax] = useState(String(assessment?.gradeMax ?? 100));
  const [due, setDue] = useState(
    assessment?.dueAt ? toISODate(new Date(assessment.dueAt)) : "",
  );

  const other = totalWeight - (assessment?.weight ?? 0);
  const projected = other + (Number(weight) || 0);

  function save() {
    if (!title.trim()) return;
    put.mutate({
      id: assessment?.id ?? newId("as"),
      courseId,
      title: title.trim(),
      kind,
      weight: Number(weight) || 0,
      gradeEarned: earned === "" ? undefined : Number(earned),
      gradeMax: earned === "" ? undefined : Number(max) || 100,
      dueAt: due ? atTime(due, "23:59").toISOString() : undefined,
    });
    onClose();
  }

  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      title={assessment ? "Edit assessment" : "New assessment"}
      description={
        projected !== 100
          ? `Weights for this course would total ${projected}%.`
          : "Weights total 100%."
      }
      footer={
        <>
          {assessment && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => {
                remove.mutate(assessment.id);
                onClose();
              }}
            >
              Delete
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!title.trim()}>
            Save
          </Button>
        </>
      }
    >
      <Field label="Title">
        <Input
          autoFocus
          value={title}
          placeholder="Assignment 3 — Code generation"
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
        />
      </Field>
      <Row>
        <Field label="Kind">
          <Select
            value={kind}
            onChange={(e) => setKind(e.target.value as AssessmentKind)}
            options={KINDS.map((k) => ({ value: k, label: k.replace("_", " ") }))}
          />
        </Field>
        <Field label="Weight (%)">
          <Input
            type="number"
            min={0}
            max={100}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </Field>
      </Row>
      <Row>
        <Field label="Mark earned" hint="Leave blank until graded">
          <Input
            type="number"
            min={0}
            value={earned}
            placeholder="—"
            onChange={(e) => setEarned(e.target.value)}
          />
        </Field>
        <Field label="Out of">
          <Input
            type="number"
            min={1}
            value={max}
            onChange={(e) => setMax(e.target.value)}
          />
        </Field>
      </Row>
      <Field label="Due">
        <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </Field>
    </Dialog>
  );
}
