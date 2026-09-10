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
  /** Pre-selects the column the "+" was clicked in. */
  kind?: ResourceKind;
  open: boolean;
  onClose: () => void;
}

export function ResourceEditor(props: Props) {
  if (!props.open) return null;
  return <Form key={props.resource?.id ?? "new"} {...props} />;
}

function Form({ resource, courseId, weekId, kind: initialKind, onClose }: Props) {
  const put = usePut("resources");
  const remove = useRemove("resources");

  const [title, setTitle] = useState(resource?.title ?? "");
  const [kind, setKind] = useState<ResourceKind>(
    resource?.kind ?? initialKind ?? "slides",
  );
  const [url, setUrl] = useState(resource?.url ?? "");
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (!title.trim()) return;
    // A page served over https cannot navigate to file://; browsers block it
    // outright. Accepting one would produce a link that renders fine and does
    // nothing when clicked, which is worse than refusing it.
    if (/^file:/i.test(url.trim())) {
      setError(
        "A browser will not open a file:// link from a web page. Upload the file to Quercus or Drive and paste that link instead.",
      );
      return;
    }
    setError(null);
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
      <Field label="Link" hint="A Quercus page, a recording, anything on the web.">
        <Input
          value={url}
          placeholder="https://…"
          onChange={(e) => setUrl(e.target.value)}
        />
      </Field>

      {error && <p className="text-meta text-[var(--danger)]">{error}</p>}
    </Dialog>
  );
}
