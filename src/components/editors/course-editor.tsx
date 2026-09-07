"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { AddButton, Button, Field, Input, Row, Select } from "@/components/ui/form";
import { usePut, useRemove } from "@/hooks/use-data";
import { newId } from "@/lib/id";
import { ACCENT_VAR, MEETING_LABEL } from "@/lib/ui";
import type { AccentKey, Course, CourseMeeting, MeetingKind } from "@/lib/types";

const ACCENTS: AccentKey[] = ["cobalt", "ember", "citrus"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const KINDS: MeetingKind[] = ["lecture", "tutorial", "lab", "ta_hours", "office_hours"];

interface Props {
  course?: Course;
  meetings: CourseMeeting[];
  open: boolean;
  onClose: () => void;
  semesterId: string;
}

export function CourseEditor(props: Props) {
  if (!props.open) return null;
  return <Form key={props.course?.id ?? "new"} {...props} />;
}

function Form({ course, meetings, onClose, semesterId }: Props) {
  const putCourse = usePut("courses");
  const removeCourse = useRemove("courses");
  const putMeeting = usePut("courseMeetings");
  const removeMeeting = useRemove("courseMeetings");

  const [code, setCode] = useState(course?.code ?? "");
  const [title, setTitle] = useState(course?.title ?? "");
  const [instructor, setInstructor] = useState(course?.instructor ?? "");
  const [accent, setAccent] = useState<AccentKey>(course?.accent ?? "cobalt");
  const [credits, setCredits] = useState(String(course?.credits ?? 0.5));
  const [quercus, setQuercus] = useState(course?.quercusUrl ?? "");
  const [rows, setRows] = useState<CourseMeeting[]>(
    meetings.filter((m) => m.courseId === course?.id),
  );
  const [courseId] = useState(() => course?.id ?? newId("course"));

  function save() {
    if (!code.trim()) return;
    putCourse.mutate({
      id: courseId,
      semesterId,
      code: code.trim().toUpperCase(),
      title: title.trim(),
      instructor: instructor.trim() || undefined,
      accent,
      credits: Number(credits) || 0.5,
      quercusUrl: quercus.trim() || undefined,
    });
    // persist meeting rows, and drop any the user removed
    const keep = new Set(rows.map((r) => r.id));
    for (const m of meetings.filter((m) => m.courseId === courseId)) {
      if (!keep.has(m.id)) removeMeeting.mutate(m.id);
    }
    for (const r of rows) putMeeting.mutate({ ...r, courseId });
    onClose();
  }

  const update = (id: string, patch: Partial<CourseMeeting>) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <Dialog
      open
      wide
      onOpenChange={(v) => !v && onClose()}
      title={course ? `Edit ${course.code}` : "New course"}
      description="Meetings repeat weekly and automatically skip reading week, holidays and closures."
      footer={
        <>
          {course && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => {
                rows.forEach((r) => removeMeeting.mutate(r.id));
                removeCourse.mutate(course.id);
                onClose();
              }}
            >
              Delete course
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!code.trim()}>
            Save
          </Button>
        </>
      }
    >
      <Row>
        <Field label="Course code">
          <Input
            autoFocus
            value={code}
            placeholder="CSC488"
            onChange={(e) => setCode(e.target.value)}
          />
        </Field>
        <Field label="Credits">
          <Input
            type="number"
            step={0.25}
            min={0}
            value={credits}
            onChange={(e) => setCredits(e.target.value)}
          />
        </Field>
      </Row>

      <Field label="Title">
        <Input
          value={title}
          placeholder="Compilers & Interpreters"
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>

      <Row>
        <Field label="Instructor">
          <Input value={instructor} onChange={(e) => setInstructor(e.target.value)} />
        </Field>
        <Field label="Colour" hint="Three validated slots">
          <div className="flex gap-1.5 pt-1">
            {ACCENTS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAccent(a)}
                aria-label={a}
                className="size-7 rounded-[4px] border-2 transition-transform"
                style={{
                  background: ACCENT_VAR[a],
                  borderColor: accent === a ? "var(--ink)" : "transparent",
                }}
              />
            ))}
          </div>
        </Field>
      </Row>

      <Field label="Quercus / course site">
        <Input
          value={quercus}
          placeholder="https://q.utoronto.ca/courses/…"
          onChange={(e) => setQuercus(e.target.value)}
        />
      </Field>

      <div className="border-line border-t pt-3.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="label">Weekly schedule</span>
          <AddButton
            onClick={() =>
              setRows((prev) => [
                ...prev,
                {
                  id: newId("mtg"),
                  courseId,
                  kind: "lecture",
                  dayOfWeek: 1,
                  startTime: "10:00",
                  endTime: "11:00",
                  location: "",
                },
              ])
            }
          >
            meeting
          </AddButton>
        </div>

        {rows.length === 0 ? (
          <p className="border-line text-faint rounded-[4px] border border-dashed px-3 py-4 text-center text-[11.5px]">
            No meetings yet.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {rows.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-1.5">
                <Select
                  className="!w-auto min-w-[104px] flex-1"
                  value={r.kind}
                  onChange={(e) => update(r.id, { kind: e.target.value as MeetingKind })}
                  options={KINDS.map((k) => ({ value: k, label: MEETING_LABEL[k] }))}
                />
                <Select
                  className="!w-auto min-w-[74px]"
                  value={String(r.dayOfWeek)}
                  onChange={(e) => update(r.id, { dayOfWeek: Number(e.target.value) })}
                  options={DAYS.map((d, i) => ({ value: String(i), label: d }))}
                />
                <Input
                  type="time"
                  className="!w-auto min-w-[96px]"
                  value={r.startTime}
                  onChange={(e) => update(r.id, { startTime: e.target.value })}
                />
                <Input
                  type="time"
                  className="!w-auto min-w-[96px]"
                  value={r.endTime}
                  onChange={(e) => update(r.id, { endTime: e.target.value })}
                />
                <Input
                  className="!w-auto min-w-[86px] flex-1"
                  placeholder="Room"
                  value={r.location ?? ""}
                  onChange={(e) => update(r.id, { location: e.target.value })}
                />
                <Button
                  variant="danger"
                  className="!px-2 !py-1"
                  onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))}
                  aria-label="Remove meeting"
                >
                  ×
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  );
}
