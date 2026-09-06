"use client";

import Link from "next/link";
import { useSemester, courseProgress } from "@/hooks/use-semester";
import { Chip, Dot, Empty, Meter, Panel, SectionLabel, Stat, ToneText } from "@/components/ui/bits";
import { ACCENT_VAR, MEETING_LABEL, hours, urgency } from "@/lib/ui";
import { daysUntil, fmt, toISODate } from "@/lib/calendar/time";

export default function Overview() {
  const s = useSemester();
  if (s.loading) return <p className="label">Loading…</p>;

  const weekNo = s.currentWeek?.weekNumber ?? 0;
  const onBreak = s.currentWeek?.isBreak;
  const termPct = s.teachingTotal ? Math.round((weekNo / s.teachingTotal) * 100) : 0;
  const todayMeetings = s.thisWeek.filter((m) => m.date === s.today);

  return (
    <div className="flex flex-col gap-9">
      {/* ---- the header line: where you are in the term ---- */}
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-[30px] leading-none font-semibold tracking-tight">
            {onBreak ? "Reading week" : weekNo ? `Week ${weekNo}` : "Fall 2026"}
          </h1>
          <p className="num mt-2 text-[12px] text-muted">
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
          right={<span className="num text-[11px] text-muted">{termPct}%</span>}
        >
          Semester progress
        </SectionLabel>
        <Meter value={termPct} color="var(--info)" height={6} />
        <div className="mt-2 flex justify-between">
          <span className="num text-[10px] text-faint">8 Sep</span>
          <span className="num text-[10px] text-faint">reading week 26–30 Oct</span>
          <span className="num text-[10px] text-faint">22 Dec</span>
        </div>
      </section>

      <div className="grid gap-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* ---- today ---- */}
        <section>
          <SectionLabel>Today</SectionLabel>
          {todayMeetings.length === 0 ? (
            <Empty>No classes scheduled today.</Empty>
          ) : (
            <ul className="flex flex-col gap-px overflow-hidden rounded-[6px] border border-line">
              {todayMeetings.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center gap-3 bg-panel px-3 py-2.5"
                >
                  <span className="num w-24 shrink-0 text-[11px] text-muted">
                    {m.startTime}–{m.endTime}
                  </span>
                  <Dot color={ACCENT_VAR[m.course.accent]} />
                  <span className="num text-[12px] font-medium">{m.course.code}</span>
                  <span className="text-[12px] text-ink-dim">
                    {MEETING_LABEL[m.meeting.kind]}
                  </span>
                  <span className="num ml-auto text-[11px] text-faint">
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
              <Link href="/board" className="num text-[11px] text-muted hover:text-ink">
                board →
              </Link>
            }
          >
            Next up
          </SectionLabel>
          {s.upcoming.length === 0 ? (
            <Empty>Nothing with a due date. Add something on the board.</Empty>
          ) : (
            <ul className="flex flex-col gap-px overflow-hidden rounded-[6px] border border-line">
              {s.upcoming.slice(0, 6).map((t) => {
                const course = t.courseId ? s.courseById.get(t.courseId) : undefined;
                const d = daysUntil(toISODate(new Date(t.dueAt!)), s.today);
                const u = urgency(d);
                return (
                  <li key={t.id} className="flex items-center gap-3 bg-panel px-3 py-2.5">
                    {course ? <Dot color={ACCENT_VAR[course.accent]} /> : <Dot color="var(--faint)" />}
                    <span className="min-w-0 flex-1 truncate text-[12.5px]">{t.title}</span>
                    {course && (
                      <span className="num hidden text-[10px] text-faint sm:inline">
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
            <Link href="/courses" className="num text-[11px] text-muted hover:text-ink">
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
                className="panel flex flex-col gap-3 p-4 transition-colors hover:border-line-strong"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="num text-[15px] font-semibold" style={{ color }}>
                    {c.code}
                  </span>
                  <span className="num text-[11px] text-muted">{pct}%</span>
                </div>
                <p className="text-[12px] leading-snug text-ink-dim">{c.title}</p>
                <Meter value={pct} color={color} />
                <p className="num text-[10.5px] text-faint">
                  {next
                    ? `Next: ${next.title}`
                    : "Nothing scheduled"}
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
