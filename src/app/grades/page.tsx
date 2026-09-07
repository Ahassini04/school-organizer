"use client";

import { useState } from "react";
import { useSemester } from "@/hooks/use-semester";
import { usePut } from "@/hooks/use-data";
import { Empty, Meter, Panel, SectionLabel, Stat } from "@/components/ui/bits";
import { AddButton } from "@/components/ui/form";
import { AssessmentEditor } from "@/components/editors/assessment-editor";
import { StatusDonut, WorkloadChart } from "@/components/charts";
import { estimateAccuracy, workloadByWeek } from "@/lib/workload";
import { ACCENT_VAR, cn } from "@/lib/ui";
import type { Assessment } from "@/lib/types";
import { gpaFrom, neededOnRemaining, standing, toLetter } from "@/lib/grades/projection";

const TARGETS = [80, 85, 90] as const;

export default function GradesPage() {
  const s = useSemester();
  const putAssessment = usePut("assessments");
  const [target, setTarget] = useState<number>(85);
  const [editing, setEditing] = useState<{ courseId: string; item?: Assessment } | null>(
    null,
  );

  if (s.loading) return <p className="label">Loading…</p>;

  const perCourse = s.courses.map((c) => {
    const mine = s.assessments.filter((a) => a.courseId === c.id);
    return { course: c, assessments: mine, standing: standing(mine) };
  });

  const gpa = gpaFrom(
    perCourse.map((p) => ({ pct: p.standing.currentPct, credits: p.course.credits })),
  );

  const load = workloadByWeek(s.weeks, s.tasks, s.focusSessions);
  const accuracy = estimateAccuracy(s.tasks);
  const peak = load.reduce((a, b) => (b.total > a.total ? b : a), load[0]);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">Grades</h1>
          <p className="num text-muted mt-1.5 text-[11px]">
            Standing is calculated across graded weight only
          </p>
        </div>
        <div className="flex gap-8">
          <Stat
            value={gpa === null ? "—" : gpa.toFixed(2)}
            label="GPA so far"
            tone={gpa !== null && gpa >= 3.7 ? "var(--ok)" : undefined}
          />
          <div>
            <div className="flex gap-1">
              {TARGETS.map((t) => (
                <button
                  key={t}
                  onClick={() => setTarget(t)}
                  className={cn(
                    "nav-btn",
                    target === t && "!text-ink !border-line-strong",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
            <p className="label mt-1.5">target</p>
          </div>
        </div>
      </div>

      {/* ---- how the term is actually loaded ---- */}
      <div className="grid gap-7 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section>
          <SectionLabel
            right={
              <span className="num text-muted text-[11px]">
                {peak && peak.total > 0 ? `peak ${peak.label} · ${peak.total}h` : "—"}
              </span>
            }
          >
            Workload by week
          </SectionLabel>
          <WorkloadChart data={load} courses={s.courses} />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            {s.courses.map((c) => (
              <span key={c.id} className="flex items-center gap-1.5">
                <span
                  className="inline-block size-2 rounded-full"
                  style={{ background: ACCENT_VAR[c.accent] }}
                />
                <span className="num text-muted text-[10px]">{c.code}</span>
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-px w-4 border-t border-dashed border-[var(--ink-dim)]" />
              <span className="num text-muted text-[10px]">logged</span>
            </span>
          </div>
        </section>

        <section>
          <SectionLabel
            right={
              accuracy.ratio ? (
                <span className="num text-muted text-[11px]">
                  est. &times;{accuracy.ratio}
                </span>
              ) : undefined
            }
          >
            Task status
          </SectionLabel>
          {s.tasks.length === 0 ? (
            <Empty>No tasks yet.</Empty>
          ) : (
            <StatusDonut tasks={s.tasks} />
          )}
        </section>
      </div>

      <div className="flex flex-col gap-6">
        {perCourse.map(({ course, assessments, standing: st }) => {
          const color = ACCENT_VAR[course.accent];
          const need = neededOnRemaining(assessments, target);
          const letter = st.currentPct !== null ? toLetter(st.currentPct) : null;
          const impossible = need !== null && need > 100;

          return (
            <section key={course.id}>
              <SectionLabel
                right={
                  <div className="flex items-center gap-2">
                    <span className="num text-muted text-[11px]">
                      {st.gradedWeight}% of {st.gradedWeight + st.remainingWeight}% graded
                    </span>
                    <AddButton onClick={() => setEditing({ courseId: course.id })}>
                      assessment
                    </AddButton>
                  </div>
                }
              >
                {course.code}
              </SectionLabel>

              <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <Panel className="p-0">
                  <ul className="flex flex-col">
                    {assessments.map((a, i) => (
                      <AssessmentRow
                        key={a.id}
                        assessment={a}
                        color={color}
                        first={i === 0}
                        onChange={(next) => putAssessment.mutate(next)}
                        onEdit={() => setEditing({ courseId: course.id, item: a })}
                      />
                    ))}
                  </ul>
                </Panel>

                <Panel className="flex flex-col justify-center gap-4">
                  <div>
                    <p className="label mb-1.5">Standing</p>
                    <p
                      className="num text-[24px] leading-none font-semibold"
                      style={{ color }}
                    >
                      {st.currentPct === null ? "—" : `${st.currentPct.toFixed(1)}%`}
                      {letter && (
                        <span className="text-muted ml-2 text-[13px]">
                          {letter.letter}
                        </span>
                      )}
                    </p>
                    <div className="mt-2.5">
                      <Meter value={st.currentPct ?? 0} color={color} />
                    </div>
                  </div>
                  <div className="border-line border-t pt-3">
                    <p className="label mb-1">To finish at {target}%</p>
                    {need === null ? (
                      <p className="text-muted text-[12px]">All work is graded.</p>
                    ) : (
                      <p
                        className="num text-[16px] font-semibold"
                        style={{ color: impossible ? "var(--danger)" : "var(--ok)" }}
                      >
                        {need.toFixed(1)}%
                        <span className="text-muted ml-1.5 text-[11px] font-normal">
                          on the remaining {st.remainingWeight}%
                        </span>
                      </p>
                    )}
                    {impossible && (
                      <p className="mt-1 text-[11px] text-[var(--danger)]">
                        Out of reach — that would need better than full marks.
                      </p>
                    )}
                  </div>
                </Panel>
              </div>
            </section>
          );
        })}
      </div>

      {perCourse.length === 0 && <Empty>No courses yet.</Empty>}

      {editing && (
        <AssessmentEditor
          assessment={editing.item}
          courseId={editing.courseId}
          open
          onClose={() => setEditing(null)}
          totalWeight={s.assessments
            .filter((a) => a.courseId === editing.courseId)
            .reduce((n, a) => n + a.weight, 0)}
        />
      )}

      <p className="text-faint text-[11px]">
        Letter grades follow the UofT 4.0 scale. GPA here covers this semester only and
        counts each course by its credit weight.
      </p>
    </div>
  );
}

function AssessmentRow({
  assessment,
  color,
  first,
  onChange,
  onEdit,
}: {
  assessment: Assessment;
  color: string;
  first: boolean;
  onChange: (next: Assessment) => void;
  onEdit: () => void;
}) {
  const pct =
    assessment.gradeEarned !== undefined && assessment.gradeMax
      ? (assessment.gradeEarned / assessment.gradeMax) * 100
      : null;

  return (
    <li
      className={cn(
        "flex items-center gap-3 px-3 py-2.5",
        !first && "border-line border-t",
      )}
    >
      <button
        onClick={onEdit}
        className="min-w-0 flex-1 truncate text-left text-[12.5px] hover:text-[var(--info)]"
        title="Edit assessment"
      >
        {assessment.title}
      </button>
      <span className="num text-muted w-12 shrink-0 text-right text-[11px]">
        {assessment.weight}%
      </span>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        max={assessment.gradeMax ?? 100}
        value={assessment.gradeEarned ?? ""}
        placeholder="—"
        aria-label={`Mark for ${assessment.title}`}
        onChange={(e) => {
          const v = e.target.value;
          onChange({
            ...assessment,
            gradeEarned: v === "" ? undefined : Number(v),
            gradeMax: assessment.gradeMax ?? 100,
          });
        }}
        className="num border-line bg-sunken text-ink placeholder:text-faint w-16 shrink-0 rounded-[3px] border px-2 py-1 text-right text-[11px]"
      />
      <span
        className="num w-12 shrink-0 text-right text-[11px]"
        style={{ color: pct === null ? "var(--faint)" : color }}
      >
        {pct === null ? "—" : `${Math.round(pct)}%`}
      </span>
    </li>
  );
}
