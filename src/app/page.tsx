"use client";

import Link from "next/link";
import { useSemester, courseProgress } from "@/hooks/use-semester";
import {
  Chip,
  Dot,
  Empty,
  Meter,
  Panel,
  SectionLabel,
  Stat,
  ToneText,
} from "@/components/ui/bits";
import { ACCENT_VAR, MEETING_LABEL, hours, urgency } from "@/lib/ui";
import { daysUntil, fmt, toISODate } from "@/lib/calendar/time";
import { StatusDonut, WorkloadChart } from "@/components/charts";
import { estimateAccuracy, workloadByWeek } from "@/lib/workload";

export default function Overview() {
  const s = useSemester();
  if (s.loading) return <p className="label">Loading…</p>;

  const weekNo = s.currentWeek?.weekNumber ?? 0;
  const onBreak = s.currentWeek?.isBreak;
  const termPct = s.teachingTotal ? Math.round((weekNo / s.teachingTotal) * 100) : 0;
  const todayMeetings = s.thisWeek.filter((m) => m.date === s.today);
  const load = workloadByWeek(s.weeks, s.tasks, s.focusSessions);
  const accuracy = estimateAccuracy(s.tasks);
  const peak = load.reduce((a, b) => (b.total > a.total ? b : a), load[0]);

  return (
    <div className="flex flex-col gap-9">
      {/* ---- the header line: where you are in the term ---- */}
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-[30px] leading-none font-semibold tracking-tight">
            {onBreak ? "Reading week" : weekNo ? `Week ${weekNo}` : "Fall 2026"}
          </h1>
          <p className="num text-muted mt-2 text-[12px]">
            {onBreak
              ? "No classes this week"
              : `${weekNo} of ${s.teachingTotal} teaching weeks · ${fmt.full(s.today)}`}
          </p>
        </div>
        <div className="flex gap-8">
          <Stat value={s.open.length} label="open" />
          <Stat
            value={s.dueThisWeek.length}
            label="due this week"
            tone={s.dueThisWeek.length ? "var(--warn)" : undefined}
          />
          <Stat
            value={s.atRisk.length}
            label="at risk"
            tone={s.atRisk.length ? "var(--danger)" : undefined}
          />
          <Stat value={hours(s.loggedMinutes)} label="logged" />
        </div>
      </section>

      {/* ---- term progress ---- */}
      <section>
        <SectionLabel
          right={<span className="num text-muted text-[11px]">{termPct}%</span>}
        >
          Semester progress
        </SectionLabel>
        <Meter value={termPct} color="var(--info)" height={6} />
        <div className="mt-2 flex justify-between">
          <span className="num text-faint text-[10px]">8 Sep</span>
          <span className="num text-faint text-[10px]">reading week 26–30 Oct</span>
          <span className="num text-faint text-[10px]">22 Dec</span>
        </div>
      </section>

      {/* ---- where the work actually falls ---- */}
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
                <Dot color={ACCENT_VAR[c.accent]} />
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

      <div className="grid gap-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* ---- today ---- */}
        <section>
          <SectionLabel>Today</SectionLabel>
          {todayMeetings.length === 0 ? (
            <Empty>No classes scheduled today.</Empty>
          ) : (
            <ul className="border-line flex flex-col gap-px overflow-hidden rounded-[6px] border">
              {todayMeetings.map((m) => (
                <li key={m.id} className="bg-panel flex items-center gap-3 px-3 py-2.5">
                  <span className="num text-muted w-24 shrink-0 text-[11px]">
                    {m.startTime}–{m.endTime}
                  </span>
                  <Dot color={ACCENT_VAR[m.course.accent]} />
                  <span className="num text-[12px] font-medium">{m.course.code}</span>
                  <span className="text-ink-dim text-[12px]">
                    {MEETING_LABEL[m.meeting.kind]}
                  </span>
                  <span className="num text-faint ml-auto text-[11px]">
                    {m.meeting.location}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ---- what's coming ---- */}
        <section>
          <SectionLabel
            right={
              <Link href="/board" className="num text-muted hover:text-ink text-[11px]">
                board →
              </Link>
            }
          >
            Next up
          </SectionLabel>
          {s.upcoming.length === 0 ? (
            <Empty>Nothing with a due date. Add something on the board.</Empty>
          ) : (
            <ul className="border-line flex flex-col gap-px overflow-hidden rounded-[6px] border">
              {s.upcoming.slice(0, 6).map((t) => {
                const course = t.courseId ? s.courseById.get(t.courseId) : undefined;
                const d = daysUntil(toISODate(new Date(t.dueAt!)), s.today);
                const u = urgency(d);
                return (
                  <li key={t.id} className="bg-panel flex items-center gap-3 px-3 py-2.5">
                    {course ? (
                      <Dot color={ACCENT_VAR[course.accent]} />
                    ) : (
                      <Dot color="var(--faint)" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-[12.5px]">
                      {t.title}
                    </span>
                    {course && (
                      <span className="num text-faint hidden text-[10px] sm:inline">
                        {course.code}
                      </span>
                    )}
                    <ToneText tone={u.tone}>{u.text}</ToneText>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* ---- courses ---- */}
      <section>
        <SectionLabel
          right={
            <Link href="/courses" className="num text-muted hover:text-ink text-[11px]">
              all courses →
            </Link>
          }
        >
          Courses
        </SectionLabel>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {s.courses.map((c) => {
            const pct = courseProgress(c, s.assessments);
            const next = s.upcoming.find((t) => t.courseId === c.id);
            const color = ACCENT_VAR[c.accent];
            return (
              <Link
                key={c.id}
                href={`/courses?c=${c.id}`}
                className="panel hover:border-line-strong flex flex-col gap-3 p-4 transition-colors"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="num text-[15px] font-semibold" style={{ color }}>
                    {c.code}
                  </span>
                  <span className="num text-muted text-[11px]">{pct}%</span>
                </div>
                <p className="text-ink-dim text-[12px] leading-snug">{c.title}</p>
                <Meter value={pct} color={color} />
                <p className="num text-faint text-[10.5px]">
                  {next ? `Next: ${next.title}` : "Nothing scheduled"}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ---- at risk ---- */}
      {s.atRisk.length > 0 && (
        <section>
          <SectionLabel>Needs attention</SectionLabel>
          <div className="flex flex-wrap gap-2">
            {s.atRisk.map((t) => {
              const course = t.courseId ? s.courseById.get(t.courseId) : undefined;
              const d = daysUntil(toISODate(new Date(t.dueAt!)), s.today);
              return (
                <Panel key={t.id} className="flex items-center gap-3 px-3 py-2">
                  {course && <Dot color={ACCENT_VAR[course.accent]} />}
                  <span className="text-[12.5px]">{t.title}</span>
                  <Chip color="var(--danger)">{urgency(d).text}</Chip>
                </Panel>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
