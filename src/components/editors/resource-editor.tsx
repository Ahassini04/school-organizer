"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button, Field, Input, Row, Select } from "@/components/ui/form";
import { usePut, useRemove } from "@/hooks/use-data";
import { newId } from "@/lib/id";
import type { Resource, ResourceKind } from "@/lib/types";

const KINDS: ResourceKind[] = ["slides", "tutorial", "reading", "recording", "link"];

interface Props {
  resource?: Resource;
  courseId: string;
  weekId?: string;
  open: boolean;
  onClose: () => void;
}

export function ResourceEditor(props: Props) {
  if (!props.open) return null;
  return <Form key={props.resource?.id ?? "new"} {...props} />;
}

function Form({ resource, courseId, weekId, onClose }: Props) {
  const put = usePut("resources");
  const remove = useRemove("resources");

  const [title, setTitle] = useState(resource?.title ?? "");
  const [kind, setKind] = useState<ResourceKind>(resource?.kind ?? "slides");
  const [url, setUrl] = useState(resource?.url ?? "");

  function save() {
    if (!title.trim()) return;
    put.mutate({
      id: resource?.id ?? newId("res"),
      courseId,
      weekId: resource?.weekId ?? weekId,
      kind,
      title: title.trim(),
      url: url.trim() || undefined,
      isDone: resource?.isDone ?? false,
    });
    onClose();
  }

  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      title={resource ? "Edit material" : "New material"}
      footer={
        <>
          {resource && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => {
                remove.mutate(resource.id);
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
      <Row>
        <Field label="Kind">
          <Select
            value={kind}
            onChange={(e) => setKind(e.target.value as ResourceKind)}
            options={KINDS.map((k) => ({ value: k, label: k }))}
          />
        </Field>
        <Field label="Title">
          <Input
            autoFocus
            value={title}
            placeholder="Week 6 — Type checking"
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save()}
          />
        </Field>
      </Row>
      <Field label="Link">
        <Input
          value={url}
          placeholder="https://…"
          onChange={(e) => setUrl(e.target.value)}
        />
      </Field>
    </Dialog>
  );
}
