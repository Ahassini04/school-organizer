"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSemester, courseProgress } from "@/hooks/use-semester";
import { usePut } from "@/hooks/use-data";
import { AddButton, Button } from "@/components/ui/form";
import { CourseEditor } from "@/components/editors/course-editor";
import { AssessmentEditor } from "@/components/editors/assessment-editor";
import { ResourceEditor } from "@/components/editors/resource-editor";
import { TaskEditor, type TaskDraft } from "@/components/editors/task-editor";
import type { Assessment } from "@/lib/types";
import { Chip, Dot, Empty, Meter, SectionLabel } from "@/components/ui/bits";
import { ACCENT_VAR, MEETING_LABEL, hours, urgency } from "@/lib/ui";
import { daysUntil, fmt, toISODate } from "@/lib/calendar/time";
import type { Resource } from "@/lib/types";

export default function CoursesPage() {
  return (
    <Suspense fallback={<p className="label">Loading…</p>}>
      <Courses />
    </Suspense>
  );
}

function Courses() {
  const params = useSearchParams();
  const selected = params.get("c");
  const s = useSemester();
  const [newCourse, setNewCourse] = useState(false);
  if (s.loading) return <p className="label">Loading…</p>;

  const course = s.courses.find((c) => c.id === selected);
  if (course) return <CourseDetail id={course.id} />;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-[26px] font-semibold tracking-tight">Courses</h1>
        <AddButton onClick={() => setNewCourse(true)}>course</AddButton>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {s.courses.map((c) => {
          const pct = courseProgress(c, s.assessments);
          const open = s.open.filter((t) => t.courseId === c.id);
          const next = s.upcoming.find((t) => t.courseId === c.id);
          const color = ACCENT_VAR[c.accent];
          const mtgs = s.meetings.filter((m) => m.courseId === c.id);
          return (
            <Link
              key={c.id}
              href={`/courses?c=${c.id}`}
              className="panel hover:border-line-strong flex flex-col gap-3 p-4 transition-colors"
            >
              <div className="flex items-baseline justify-between">
                <span className="num text-[16px] font-semibold" style={{ color }}>
                  {c.code}
                </span>
                <span className="num text-muted text-[11px]">{pct}%</span>
              </div>
              <p className="text-ink-dim text-[12.5px] leading-snug">{c.title}</p>
              <Meter value={pct} color={color} />
              <div className="flex flex-wrap gap-1.5">
                <Chip>{open.length} open</Chip>
                <Chip>{mtgs.length} meetings/wk</Chip>
              </div>
              {next && <p className="num text-faint text-[10.5px]">Next: {next.title}</p>}
            </Link>
          );
        })}
      </div>

      <CourseEditor
        open={newCourse}
        onClose={() => setNewCourse(false)}
        meetings={s.meetings}
        semesterId={s.semester.id}
      />
    </div>
  );
}

function CourseDetail({ id }: { id: string }) {
  const s = useSemester();
  const router = useRouter();
  const putResource = usePut("resources");
  const [editCourse, setEditCourse] = useState(false);
  const [assessment, setAssessment] = useState<{ item?: Assessment } | null>(null);
  const [resource, setResource] = useState<{ item?: Resource } | null>(null);
  const [draft, setDraft] = useState<TaskDraft | null>(null);
  const course = s.courses.find((c) => c.id === id);
  if (!course) return <Empty>Course not found.</Empty>;

  const color = ACCENT_VAR[course.accent];
  const pct = courseProgress(course, s.assessments);
  const mine = s.assessments.filter((a) => a.courseId === id);
  const tasks = s.tasks.filter((t) => t.courseId === id);
  const meetings = s.meetings.filter((m) => m.courseId === id);
  const resources = s.resources.filter((r) => r.courseId === id);

  const weeks = s.weeks.filter((w) => w.start <= s.semester.endDate);

  const toggle = (r: Resource) => putResource.mutate({ ...r, isDone: !r.isDone });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <button
          onClick={() => router.push("/courses")}
          className="num text-muted hover:text-ink mb-4 text-[11px]"
        >
          ← all courses
        </button>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="num text-[30px] leading-none font-semibold" style={{ color }}>
              {course.code}
            </h1>
            <p className="text-ink-dim mt-2 text-[14px]">{course.title}</p>
          </div>
          <div className="flex items-end gap-4">
            <div className="min-w-[180px]">
              <div className="mb-1.5 flex justify-between">
                <span className="label">graded</span>
                <span className="num text-[11px]">{pct}%</span>
              </div>
              <Meter value={pct} color={color} height={6} />
            </div>
            <Button onClick={() => setEditCourse(true)}>Edit course</Button>
          </div>
        </div>
      </div>

      <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section>
          <SectionLabel
            right={<AddButton onClick={() => setEditCourse(true)}>meeting</AddButton>}
          >
            Weekly schedule
          </SectionLabel>
          <ul className="border-line flex flex-col gap-px overflow-hidden rounded-[6px] border">
            {meetings.length === 0 && (
              <li className="bg-panel text-faint px-3 py-4 text-center text-[11.5px]">
                No meetings yet — add your timetable.
              </li>
            )}
            {meetings.map((m) => (
              <li
                key={m.id}
                onClick={() => setEditCourse(true)}
                className="bg-panel hover:bg-panel-raised flex cursor-pointer items-center gap-3 px-3 py-2.5"
              >
                <span className="num text-muted w-10 text-[11px]">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][m.dayOfWeek]}
                </span>
                <span className="num w-24 text-[11px]">
                  {m.startTime}–{m.endTime}
                </span>
                <span className="text-ink-dim text-[12px]">{MEETING_LABEL[m.kind]}</span>
                <span className="num text-faint ml-auto text-[11px]">{m.location}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <SectionLabel
            right={
              <div className="flex items-center gap-2">
                <span className="num text-muted text-[11px]">
                  {mine.reduce((n, a) => n + a.weight, 0)}% total
                </span>
                <AddButton onClick={() => setAssessment({})}>assessment</AddButton>
              </div>
            }
          >
            Assessments
          </SectionLabel>
          <ul className="border-line flex flex-col gap-px overflow-hidden rounded-[6px] border">
            {mine.map((a) => (
              <li
                key={a.id}
                onClick={() => setAssessment({ item: a })}
                className="bg-panel hover:bg-panel-raised flex cursor-pointer items-center gap-3 px-3 py-2.5"
              >
                <span className="min-w-0 flex-1 truncate text-[12.5px]">{a.title}</span>
                <span className="num text-muted text-[11px]">{a.weight}%</span>
                <span className="num w-14 text-right text-[11px]">
                  {a.gradeEarned !== undefined && a.gradeMax
                    ? `${Math.round((a.gradeEarned / a.gradeMax) * 100)}%`
                    : "—"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section>
        <SectionLabel
          right={<AddButton onClick={() => setResource({})}>material</AddButton>}
        >
          Materials
        </SectionLabel>
        {resources.length === 0 ? (
          <Empty>No slides, tutorials or readings added yet.</Empty>
        ) : (
          <ul className="border-line flex flex-col gap-px overflow-hidden rounded-[6px] border">
            {resources.map((r) => (
              <li
                key={r.id}
                onClick={() => setResource({ item: r })}
                className="bg-panel hover:bg-panel-raised flex cursor-pointer items-center gap-3 px-3 py-2.5"
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggle(r);
                  }}
                  aria-label={r.isDone ? "Mark as not done" : "Mark as done"}
                  className="grid size-4 shrink-0 place-items-center rounded-[3px] border transition-colors"
                  style={{
                    borderColor: r.isDone ? color : "var(--line-strong)",
                    background: r.isDone ? color : "transparent",
                  }}
                >
                  {r.isDone && (
                    <svg viewBox="0 0 10 8" className="size-2.5" aria-hidden="true">
                      <path
                        d="M1 4l2.5 2.5L9 1"
                        fill="none"
                        stroke="var(--ground)"
                        strokeWidth="2"
                      />
                    </svg>
                  )}
                </button>
                <span
                  className={`text-[12.5px] ${r.isDone ? "text-faint line-through" : ""}`}
                >
                  {r.title}
                </span>
                <Chip className="ml-auto">{r.kind}</Chip>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <SectionLabel
          right={
            <AddButton onClick={() => setDraft({ defaults: { courseId: id } })}>
              task
            </AddButton>
          }
        >
          Tasks
        </SectionLabel>
        {tasks.length === 0 ? (
          <Empty>Nothing on the board for this course.</Empty>
        ) : (
          <ul className="border-line flex flex-col gap-px overflow-hidden rounded-[6px] border">
            {tasks.map((t) => {
              const d = t.dueAt ? daysUntil(toISODate(new Date(t.dueAt)), s.today) : null;
              const u = urgency(d);
              return (
                <li
                  key={t.id}
                  onClick={() => setDraft({ task: t })}
                  className="bg-panel hover:bg-panel-raised flex cursor-pointer items-center gap-3 px-3 py-2.5"
                >
                  <Dot color={t.status === "done" ? "var(--faint)" : color} />
                  <span
                    className={`min-w-0 flex-1 truncate text-[12.5px] ${t.status === "done" ? "text-faint line-through" : ""}`}
                  >
                    {t.title}
                  </span>
                  <span className="num text-faint text-[10.5px]">
                    {hours(t.estimatedMinutes)}
                  </span>
                  {t.dueAt && t.status !== "done" && (
                    <span
                      className="num text-[11px]"
                      style={{ color: `var(--${u.tone === "none" ? "muted" : u.tone})` }}
                    >
                      {fmt.full(toISODate(new Date(t.dueAt)))}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="text-faint text-[11px]">
        {weeks.filter((w) => !w.isBreak && w.weekNumber > 0).length} teaching weeks in
        this term; reading week 26–30 Oct is excluded from the schedule above.
      </p>

      <CourseEditor
        course={course}
        open={editCourse}
        onClose={() => setEditCourse(false)}
        meetings={s.meetings}
        semesterId={s.semester.id}
      />
      <AssessmentEditor
        assessment={assessment?.item}
        courseId={id}
        open={assessment !== null}
        onClose={() => setAssessment(null)}
        totalWeight={mine.reduce((n, a) => n + a.weight, 0)}
      />
      <ResourceEditor
        resource={resource?.item}
        courseId={id}
        open={resource !== null}
        onClose={() => setResource(null)}
      />
      <TaskEditor
        draft={draft}
        onClose={() => setDraft(null)}
        courses={s.courses}
        labels={s.labels}
        semesterId={s.semester.id}
        allTasks={s.tasks}
      />
    </div>
  );
}
