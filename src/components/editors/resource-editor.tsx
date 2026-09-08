"use client";

import { useRef, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button, Field, Input, Row, Select } from "@/components/ui/form";
import { usePut, useRemove } from "@/hooks/use-data";
import { useRemove as useRemoveStore } from "@/hooks/use-data";
import { newId } from "@/lib/id";
import { formatBytes, MAX_FILE_BYTES, openFile, storeFile } from "@/lib/files";
import type { Resource, ResourceKind, StoredFile } from "@/lib/types";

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

  const removeFile = useRemoveStore("files");
  const fileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(resource?.title ?? "");
  const [kind, setKind] = useState<ResourceKind>(
    resource?.kind ?? initialKind ?? "slides",
  );
  const [url, setUrl] = useState(resource?.url ?? "");
  const [fileId, setFileId] = useState(resource?.fileId);
  const [upload, setUpload] = useState<StoredFile | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function attach(file: File) {
    setError(null);
    if (file.size > MAX_FILE_BYTES) {
      setError(
        `That file is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_FILE_BYTES)}.`,
      );
      return;
    }
    const stored = await storeFile(file);
    // Replacing an attachment shouldn't leave the old blob behind.
    if (fileId) removeFile.mutate(fileId);
    setFileId(stored.id);
    setUpload(stored);
    if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ""));
  }

  function save() {
    if (!title.trim()) return;
    put.mutate({
      id: resource?.id ?? newId("res"),
      courseId,
      weekId: resource?.weekId ?? weekId,
      kind,
      title: title.trim(),
      url: url.trim() || undefined,
      fileId,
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

      <Field
        label="File"
        hint={`Stored in this browser. Up to ${formatBytes(MAX_FILE_BYTES)}.`}
      >
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) attach(f);
            e.target.value = "";
          }}
        />
        {fileId ? (
          <div className="border-line bg-sunken flex items-center gap-2 rounded-[4px] border px-2.5 py-1.5">
            <button
              type="button"
              onClick={() => openFile(fileId)}
              className="text-ink min-w-0 flex-1 truncate text-left text-[12.5px] hover:text-[var(--info)]"
            >
              {upload?.name ?? resource?.title ?? "Attached file"}
            </button>
            {upload && (
              <span className="num text-faint shrink-0 text-[10.5px]">
                {formatBytes(upload.size)}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                removeFile.mutate(fileId);
                setFileId(undefined);
                setUpload(null);
              }}
              className="text-faint shrink-0 text-[11px] hover:text-[var(--danger)]"
            >
              remove
            </button>
          </div>
        ) : (
          <Button type="button" onClick={() => fileRef.current?.click()}>
            Choose a file…
          </Button>
        )}
        {error && <p className="text-[11px] text-[var(--danger)]">{error}</p>}
      </Field>
    </Dialog>
  );
}
