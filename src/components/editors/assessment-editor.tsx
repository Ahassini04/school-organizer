"use client";

import { useMemo, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button, Field, Input, Row, Select } from "@/components/ui/form";
import { usePut, usePutMany, useRemove, useRemoveMany } from "@/hooks/use-data";
import { useSemester } from "@/hooks/use-semester";
import { newId } from "@/lib/id";
import { atTime, toISODate } from "@/lib/calendar/time";
import {
  REPEAT_OPTIONS,
  describeRepeat,
  planRepeat,
  type RepeatFreq,
} from "@/lib/calendar/repeat";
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
  const putAll = usePutMany("assessments");
  const remove = useRemove("assessments");
  const removeAll = useRemoveMany("assessments");
  const s = useSemester();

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
  const [freq, setFreq] = useState<RepeatFreq>("none");
  const [until, setUntil] = useState("");

  const repeats = !assessment && freq !== "none" && Boolean(due) && Boolean(until);
  const plan = useMemo(
    () =>
      repeats
        ? planRepeat({ first: due, until, freq, skip: s.closedDays })
        : { dates: due ? [due] : [], skipped: [], capped: false },
    [repeats, due, until, freq, s.closedDays],
  );
  const count = Math.max(plan.dates.length, 1);
  const series = assessment?.seriesId
    ? s.assessments.filter((a) => a.seriesId === assessment.seriesId)
    : [];

  const other = totalWeight - (assessment?.weight ?? 0);
  /**
   * The weight field is per occurrence, so ten weekly quizzes at 2% is 20% of
   * the course. Multiplying here is what keeps the running total honest --
   * otherwise the dialog would cheerfully report "weights total 100%" while
   * writing 1000%.
   */
  const projected = other + (Number(weight) || 0) * count;

  function save() {
    if (!title.trim()) return;
    const base = {
      courseId,
      title: title.trim(),
      kind,
      weight: Number(weight) || 0,
    };

    if (plan.dates.length > 1) {
      const seriesId = newId("series");
      putAll.mutate(
        plan.dates.map((date, i) => ({
          ...base,
          id: newId("as"),
          seriesId,
          // A mark can only belong to the occurrence that has happened; copying
          // it forward would invent grades for quizzes not yet written.
          gradeEarned: i === 0 && earned !== "" ? Number(earned) : undefined,
          gradeMax: i === 0 && earned !== "" ? Number(max) || 100 : undefined,
          dueAt: atTime(date, "23:59").toISOString(),
        })),
      );
      onClose();
      return;
    }

    put.mutate({
      ...base,
      id: assessment?.id ?? newId("as"),
      seriesId: assessment?.seriesId,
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
      description={[
        describeRepeat(plan, "assessment"),
        projected !== 100
          ? `Weights for this course would total ${projected}%.`
          : "Weights total 100%.",
      ]
        .filter(Boolean)
        .join(" ")}
      footer={
        <>
          {assessment && (
            <div className="mr-auto flex gap-2">
              <Button
                variant="danger"
                onClick={() => {
                  remove.mutate(assessment.id);
                  onClose();
                }}
              >
                Delete
              </Button>
              {series.length > 1 && (
                <Button
                  variant="danger"
                  onClick={() => {
                    removeAll.mutate(series.map((a) => a.id));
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

      {assessment ? (
        series.length > 1 && (
          <p className="text-faint text-micro">
            One of {series.length} repeats. Editing changes only this one, so a mark
            entered here counts for this occurrence alone.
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
            <Field label="Repeat until" hint="Weight above is per occurrence">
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
    </Dialog>
  );
}
