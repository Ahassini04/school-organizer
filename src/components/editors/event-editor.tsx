"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button, Field, Input, Row, Select } from "@/components/ui/form";
import { usePut, useRemove } from "@/hooks/use-data";
import { newId } from "@/lib/id";
import type { AcademicEvent, AcademicEventKind } from "@/lib/types";

const KINDS: AcademicEventKind[] = [
  "holiday",
  "reading_week",
  "exam_period",
  "deadline",
  "term_boundary",
];

interface Props {
  event?: AcademicEvent;
  open: boolean;
  onClose: () => void;
  semesterId: string;
}

export function EventEditor(props: Props) {
  if (!props.open) return null;
  return <Form key={props.event?.id ?? "new"} {...props} />;
}

function Form({ event, onClose, semesterId }: Props) {
  const put = usePut("academicEvents");
  const remove = useRemove("academicEvents");

  const [title, setTitle] = useState(event?.title ?? "");
  const [kind, setKind] = useState<AcademicEventKind>(event?.kind ?? "holiday");
  const [start, setStart] = useState(event?.startDate ?? "");
  const [end, setEnd] = useState(event?.endDate ?? "");
  const [cancels, setCancels] = useState(event?.cancelsClasses ?? true);

  function save() {
    if (!title.trim() || !start) return;
    put.mutate({
      id: event?.id ?? newId("evt"),
      semesterId,
      title: title.trim(),
      kind,
      startDate: start,
      endDate: end || start,
      source: event?.source ?? "custom",
      cancelsClasses: cancels,
      note: event?.note,
    });
    onClose();
  }

  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      title={event ? "Edit term date" : "New term date"}
      description="Anything that cancels classes also suppresses class occurrences in the calendar and shades the timeline."
      footer={
        <>
          {event && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => {
                remove.mutate(event.id);
                onClose();
              }}
            >
              Delete
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!title.trim() || !start}>
            Save
          </Button>
        </>
      }
    >
      <Field label="Title">
        <Input
          autoFocus
          value={title}
          placeholder="Fall Reading Week"
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      <Row>
        <Field label="From">
          <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="To" hint="Leave blank for a single day">
          <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      </Row>
      <Row>
        <Field label="Kind">
          <Select
            value={kind}
            onChange={(e) => setKind(e.target.value as AcademicEventKind)}
            options={KINDS.map((k) => ({ value: k, label: k.replace("_", " ") }))}
          />
        </Field>
        <Field label="Classes">
          <Select
            value={cancels ? "yes" : "no"}
            onChange={(e) => setCancels(e.target.value === "yes")}
            options={[
              { value: "yes", label: "Cancelled" },
              { value: "no", label: "Running" },
            ]}
          />
        </Field>
      </Row>
    </Dialog>
  );
}
