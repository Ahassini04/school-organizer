"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSemester } from "@/hooks/use-semester";
import { usePut, useRemove } from "@/hooks/use-data";
import { Chip, Empty, Panel, SectionLabel } from "@/components/ui/bits";
import { AddButton, Button, Field, Input } from "@/components/ui/form";
import { EventEditor } from "@/components/editors/event-editor";
import { SyncPanel } from "@/components/sync-panel";
import { CourseEditor } from "@/components/editors/course-editor";
import { getAdapter, STORES } from "@/lib/data";
import { reseed, startFresh } from "@/lib/data/bootstrap";
import { newId } from "@/lib/id";
import { fmt } from "@/lib/calendar/time";
import { ACCENT_VAR } from "@/lib/ui";
import type { AcademicEvent, Course, Label } from "@/lib/types";

export default function SettingsPage() {
  const s = useSemester();
  const qc = useQueryClient();
  const putSemester = usePut("semesters");
  const putLabel = usePut("labels");
  const removeLabel = useRemove("labels");
  const fileRef = useRef<HTMLInputElement>(null);

  const [event, setEvent] = useState<{ item?: AcademicEvent } | null>(null);
  const [course, setCourse] = useState<{ item?: Course } | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  if (s.loading) return <p className="label">Loading…</p>;

  const refreshAll = () =>
    Promise.all(STORES.map((k) => qc.invalidateQueries({ queryKey: [k] })));

  async function exportJson() {
    const data = await getAdapter().dump();
    // Uploaded files are Blobs. JSON.stringify turns a Blob into `{}`, so
    // including them would write a backup that looks complete and silently
    // isn't. They are dropped deliberately, and the UI says so.
    const { files: _files, ...rest } = data;
    void _files;
    const blob = new Blob([JSON.stringify(rest, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `uni-planner-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importJson(file: File) {
    setBusy("Importing…");
    try {
      const parsed = JSON.parse(await file.text());
      await getAdapter().restore(parsed);
      await refreshAll();
    } catch {
      setBusy("That file could not be read as a Uni Planner backup.");
      setTimeout(() => setBusy(null), 4000);
      return;
    }
    setBusy(null);
  }

  return (
    <div className="flex flex-col gap-9">
      <div>
        <h1 className="text-h2 font-semibold tracking-tight">Settings</h1>
        <p className="num text-muted text-meta mt-1.5">
          Everything here is editable — nothing is hard-coded into the app.
        </p>
      </div>

      {/* ---- term ---- */}
      <section>
        <SectionLabel>Semester</SectionLabel>
        <Panel className="grid gap-3 sm:grid-cols-3">
          <Field label="Name">
            <Input
              value={s.semester.name}
              onChange={(e) =>
                putSemester.mutate({ ...s.semester, name: e.target.value })
              }
            />
          </Field>
          <Field label="First day of classes">
            <Input
              type="date"
              value={s.semester.startDate}
              onChange={(e) =>
                putSemester.mutate({ ...s.semester, startDate: e.target.value })
              }
            />
          </Field>
          <Field label="Last day of term">
            <Input
              type="date"
              value={s.semester.endDate}
              onChange={(e) =>
                putSemester.mutate({ ...s.semester, endDate: e.target.value })
              }
            />
          </Field>
        </Panel>
      </section>

      {/* ---- term dates ---- */}
      <section>
        <SectionLabel right={<AddButton onClick={() => setEvent({})}>date</AddButton>}>
          Term dates &amp; closures
        </SectionLabel>
        <ul className="list flex flex-col gap-px">
          {[...s.events]
            .sort((a, b) => a.startDate.localeCompare(b.startDate))
            .map((e) => (
              <li
                key={e.id}
                onClick={() => setEvent({ item: e })}
                className="bg-panel hover:bg-panel-raised flex cursor-pointer items-center gap-3 px-3 py-2.5"
              >
                <span className="num text-muted text-meta w-32 shrink-0">
                  {fmt.full(e.startDate)}
                  {e.endDate !== e.startDate && ` – ${fmt.full(e.endDate)}`}
                </span>
                <span className="text-body min-w-0 flex-1 truncate">{e.title}</span>
                {e.cancelsClasses && <Chip color="var(--danger)">no classes</Chip>}
                <Chip>{e.source}</Chip>
              </li>
            ))}
        </ul>
      </section>

      {/* ---- courses ---- */}
      <section>
        <SectionLabel right={<AddButton onClick={() => setCourse({})}>course</AddButton>}>
          Courses &amp; schedule
        </SectionLabel>
        <ul className="list flex flex-col gap-px">
          {s.courses.map((c) => (
            <li
              key={c.id}
              onClick={() => setCourse({ item: c })}
              className="bg-panel hover:bg-panel-raised flex cursor-pointer items-center gap-3 px-3 py-2.5"
            >
              <span
                className="num text-meta w-20 shrink-0 font-semibold"
                style={{ color: ACCENT_VAR[c.accent] }}
              >
                {c.code}
              </span>
              <span className="text-body min-w-0 flex-1 truncate">{c.title}</span>
              <span className="num text-faint text-micro">
                {s.meetings.filter((m) => m.courseId === c.id).length} meetings/wk
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* ---- labels ---- */}
      <section>
        <SectionLabel>Labels</SectionLabel>
        <div className="flex flex-wrap items-center gap-2">
          {s.labels.map((l: Label) => (
            <span
              key={l.id}
              className="num border-line text-ink-dim text-meta flex items-center gap-2 rounded-full border px-2.5 py-1"
            >
              {l.name}
              <button
                onClick={() => removeLabel.mutate(l.id)}
                aria-label={`Remove ${l.name}`}
                className="text-faint hover:text-[var(--danger)]"
              >
                ×
              </button>
            </span>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newLabel.trim()) return;
              putLabel.mutate({
                id: newId("label"),
                semesterId: s.semester.id,
                name: newLabel.trim(),
                accent: "slate",
              });
              setNewLabel("");
            }}
          >
            <Input
              value={newLabel}
              placeholder="+ new label"
              onChange={(e) => setNewLabel(e.target.value)}
              className="!text-meta !w-36 !py-1"
            />
          </form>
        </div>
      </section>

      {/* ---- sync ---- */}
      <section>
        <SectionLabel>Sync</SectionLabel>
        <SyncPanel />
      </section>

      {/* ---- data ---- */}
      <section>
        <SectionLabel>Your data</SectionLabel>
        <Panel className="flex flex-col gap-3">
          <p className="text-ink-dim text-meta">
            Export regularly whatever else is set up. Uploaded course files are not part
            of the JSON backup — a Blob cannot survive a round trip through JSON — so
            keep your own copies of anything you have not also stored elsewhere.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={exportJson}>Export JSON</Button>
            <Button onClick={() => fileRef.current?.click()}>Import JSON</Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importJson(f);
                e.target.value = "";
              }}
            />
            <Button
              variant="danger"
              className="ml-auto"
              onClick={async () => {
                if (
                  !confirm(
                    "Delete the sample courses, meetings, materials, assessments and tasks, ready for your real ones?\n\nTerm dates, closures and labels are kept. This cannot be undone — export first if you want a copy.",
                  )
                )
                  return;
                setBusy("Clearing…");
                await startFresh();
                await refreshAll();
                setBusy(null);
              }}
            >
              Start fresh
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (
                  !confirm(
                    "Replace everything with a fresh set of sample data? Your current data will be deleted.",
                  )
                )
                  return;
                setBusy("Reseeding…");
                await reseed();
                await refreshAll();
                setBusy(null);
              }}
            >
              Reset to sample data
            </Button>
          </div>
          {busy && <p className="num text-meta text-[var(--warn)]">{busy}</p>}
        </Panel>
      </section>

      {s.events.length === 0 && <Empty>No term dates yet.</Empty>}

      {event && (
        <EventEditor
          event={event.item}
          open
          onClose={() => setEvent(null)}
          semesterId={s.semester.id}
        />
      )}
      {course && (
        <CourseEditor
          course={course.item}
          open
          onClose={() => setCourse(null)}
          meetings={s.meetings}
          semesterId={s.semester.id}
        />
      )}
    </div>
  );
}
