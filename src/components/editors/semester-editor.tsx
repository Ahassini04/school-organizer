"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button, DateInput, Field, Input, Row, Select } from "@/components/ui/form";
import { usePut, useRemove } from "@/hooks/use-data";
import { useActiveSemester } from "@/lib/active-semester";
import { newId } from "@/lib/id";
import type { Semester, Term } from "@/lib/types";

const TERMS: Term[] = ["fall", "winter", "summer"];

/** Rough UofT shape, so a new term opens with plausible dates to edit. */
const DEFAULT_SPAN: Record<Term, { start: string; end: string }> = {
  fall: { start: "09-08", end: "12-22" },
  winter: { start: "01-06", end: "04-30" },
  summer: { start: "05-05", end: "08-15" },
};

function titleCase(t: Term) {
  return t[0].toUpperCase() + t.slice(1);
}

interface Props {
  semester?: Semester;
  open: boolean;
  onClose: () => void;
}

export function SemesterEditor(props: Props) {
  if (!props.open) return null;
  return <Form key={props.semester?.id ?? "new"} {...props} />;
}

function Form({ semester, onClose }: Props) {
  const put = usePut("semesters");
  const remove = useRemove("semesters");
  const setActive = useActiveSemester((z) => z.setId);

  const nextYear = new Date().getFullYear();
  const [term, setTerm] = useState<Term>(semester?.term ?? "winter");
  const [year, setYear] = useState(String(semester?.year ?? nextYear + 1));
  const [name, setName] = useState(semester?.name ?? "");
  const [startDate, setStartDate] = useState(
    semester?.startDate ?? `${nextYear + 1}-${DEFAULT_SPAN.winter.start}`,
  );
  const [endDate, setEndDate] = useState(
    semester?.endDate ?? `${nextYear + 1}-${DEFAULT_SPAN.winter.end}`,
  );

  /** Editing term or year re-derives the dates and name until you type one. */
  function retarget(nextTerm: Term, nextYear: string) {
    setTerm(nextTerm);
    setYear(nextYear);
    if (semester) return;
    const span = DEFAULT_SPAN[nextTerm];
    setStartDate(`${nextYear}-${span.start}`);
    setEndDate(`${nextYear}-${span.end}`);
  }

  const resolvedName = name.trim() || `${titleCase(term)} ${year}`;
  const invalid = endDate < startDate;

  function save() {
    if (invalid) return;
    const row: Semester = {
      id: semester?.id ?? newId("sem"),
      name: resolvedName,
      term,
      year: Number(year) || nextYear,
      startDate,
      endDate,
      isActive: semester?.isActive ?? false,
    };
    put.mutate(row);
    // A term you just created is almost certainly the one you want to see.
    if (!semester) setActive(row.id);
    onClose();
  }

  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      title={semester ? "Edit semester" : "New semester"}
      description={
        semester
          ? undefined
          : "Courses, tasks and term dates are scoped to a semester. A new one starts empty."
      }
      footer={
        <>
          {semester && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => {
                if (
                  !confirm(
                    `Delete ${semester.name}? Its courses and tasks stay in the database but will no longer be reachable.`,
                  )
                )
                  return;
                remove.mutate(semester.id);
                onClose();
              }}
            >
              Delete
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={invalid}>
            Save
          </Button>
        </>
      }
    >
      <Row>
        <Field label="Term">
          <Select
            value={term}
            onChange={(e) => retarget(e.target.value as Term, year)}
            options={TERMS.map((t) => ({ value: t, label: titleCase(t) }))}
          />
        </Field>
        <Field label="Year">
          <Input
            type="number"
            value={year}
            onChange={(e) => retarget(term, e.target.value)}
          />
        </Field>
      </Row>

      <Field label="Name" hint={`Leave blank for "${titleCase(term)} ${year}".`}>
        <Input
          value={name}
          placeholder={`${titleCase(term)} ${year}`}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>

      <Row>
        <Field label="First day of classes">
          <DateInput value={startDate} onChange={setStartDate} />
        </Field>
        <Field label="Last day of exams">
          <DateInput value={endDate} onChange={setEndDate} />
        </Field>
      </Row>

      {invalid && (
        <p className="text-micro text-[var(--danger)]">
          The end date is before the start date.
        </p>
      )}

      {!semester && (
        <p className="text-faint text-micro">
          Holidays and reading week are not guessed for you — add them under Settings →
          Term dates once you have the sessional calendar.
        </p>
      )}
    </Dialog>
  );
}
