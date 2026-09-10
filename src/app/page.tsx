"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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
import { ACCENT_VAR, MEETING_LABEL, cn, urgency } from "@/lib/ui";
import { CalendarGrid } from "@/components/calendar-grid";
import { TaskEditor, type TaskDraft } from "@/components/editors/task-editor";
import {
  calendarRange,
  monthKey,
  monthsInRange,
  shiftAnchor,
  type CalendarView,
} from "@/lib/calendar/range";
import { atTime, daysUntil, fmt, monthBounds, toISODate } from "@/lib/calendar/time";
import type { ISODate } from "@/lib/types";

export default function Overview() {
  const s = useSemester();
  const [view, setView] = useState<CalendarView>("month");
  // A real date, not an offset from today, so the header can name the month.
  const [anchor, setAnchor] = useState<ISODate>(() => monthBounds(s.today).start);
  const [draft, setDraft] = useState<TaskDraft | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const toggleCourse = (id: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const range = useMemo(() => calendarRange(view, anchor), [view, anchor]);

  // The months the term actually spans, so you can jump straight to November.
  const termMonths = useMemo(
    () => monthsInRange(s.semester.startDate, s.semester.endDate),
    [s.semester.startDate, s.semester.endDate],
  );

  if (s.loading) return <p className="label">Loading…</p>;

  const weekNo = s.currentWeek?.weekNumber ?? 0;
  const onBreak = s.currentWeek?.isBreak;
  const termPct = s.teachingTotal ? Math.round((weekNo / s.teachingTotal) * 100) : 0;
  const todayMeetings = s.next14.filter((m) => m.date === s.today);
  // On a holiday, a weekend, or the week before term there is nothing today —
  // showing the next day that *does* have classes is more use than an empty box.
  const nextClassDay = todayMeetings.length
    ? null
    : (s.next14.find((m) => m.date > s.today)?.date ?? null);
  const shown = nextClassDay
    ? s.next14.filter((m) => m.date === nextClassDay)
    : todayMeetings;

  return (
    <div className="flex flex-col gap-9">
      {/* ---- the header line: where you are in the term ---- */}
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-h1 leading-none font-semibold tracking-tight">
            {onBreak ? "Reading week" : weekNo ? `Week ${weekNo}` : "Fall 2026"}
          </h1>
          <p className="num text-muted text-meta mt-2">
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
        </div>
      </section>

      {/* ---- term progress ---- */}
      <section>
        <SectionLabel
          right={<span className="num text-muted text-meta">{termPct}%</span>}
        >
          Semester progress
        </SectionLabel>
        <Meter value={termPct} color="var(--info)" height={6} />
        <div className="mt-2 flex justify-between">
          <span className="num text-faint text-micro">8 Sep</span>
          <span className="num text-faint text-micro">reading week 26–30 Oct</span>
          <span className="num text-faint text-micro">22 Dec</span>
        </div>
      </section>

      {/* ---- the calendar, in place of the charts ---- */}
      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="flex items-baseline gap-3">
            <h2 className="text-h2 leading-none font-semibold tracking-tight">
              {view === "month"
                ? fmt.monthYear(anchor)
                : `${fmt.full(range.start)} — ${fmt.full(range.end)}`}
            </h2>
            {view === "month" && (
              <span className="num text-faint text-meta">
                {fmt.full(range.start)} — {fmt.full(range.end)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setAnchor((a) => shiftAnchor(view, a, -1))}
              className="nav-btn"
              aria-label={view === "month" ? "Previous month" : "Previous week"}
            >
              ←
            </button>
            <button
              onClick={() =>
                setAnchor(view === "month" ? monthBounds(s.today).start : s.today)
              }
              className="nav-btn"
            >
              today
            </button>
            <button
              onClick={() => setAnchor((a) => shiftAnchor(view, a, 1))}
              className="nav-btn"
              aria-label={view === "month" ? "Next month" : "Next week"}
            >
              →
            </button>
            <span className="bg-line mx-1 h-4 w-px" />
            {(["week", "month"] as CalendarView[]).map((v) => (
              <button
                key={v}
                onClick={() => {
                  setAnchor((a) => (v === "month" ? monthBounds(a).start : a));
                  setView(v);
                }}
                className={cn("nav-btn", view === v && "!text-ink !border-line-strong")}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {/* Months and course filters share one line: they are both "narrow
            what the grid shows", and stacking them pushed the calendar down
            a whole row for no reason. */}
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          {view === "month" &&
            termMonths.map((m) => (
              <button
                key={m}
                onClick={() => setAnchor(m)}
                className={cn(
                  "num text-micro rounded-full border px-2.5 py-1 transition-colors",
                  monthKey(m) === monthKey(anchor)
                    ? "border-line-strong text-ink bg-[rgba(127,178,255,0.14)]"
                    : "border-line text-muted hover:text-ink",
                )}
              >
                {fmt.monthShort(m)}
              </button>
            ))}
          {/* Only a separator when there is something on both sides of it. */}
          {view === "month" && s.courses.length > 0 && (
            <span className="bg-line mx-1.5 h-4 w-px" />
          )}
          {s.courses.map((c) => (
            <button
              key={c.id}
              onClick={() => toggleCourse(c.id)}
              className={cn(
                "num text-micro flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-opacity",
                hidden.has(c.id)
                  ? "border-line text-faint opacity-50"
                  : "border-line text-ink-dim",
              )}
            >
              <Dot color={ACCENT_VAR[c.accent]} />
              {c.code}
            </button>
          ))}
        </div>
        <CalendarGrid
          range={range}
          focusMonth={view === "month" ? monthKey(anchor) : undefined}
          hidden={hidden}
          onDayClick={(d) =>
            setDraft({ defaults: { dueAt: atTime(d, "23:59").toISOString() } })
          }
          onTaskClick={(task) => setDraft({ task })}
        />
      </section>

      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* ---- today ---- */}
        <section>
          <SectionLabel
            right={
              nextClassDay ? (
                <span className="num text-muted text-meta">
                  nothing today · next {fmt.full(nextClassDay)}
                </span>
              ) : undefined
            }
          >
            {nextClassDay ? "Next teaching day" : "Today"}
          </SectionLabel>
          {shown.length === 0 ? (
            <Empty>No classes scheduled in the next two weeks.</Empty>
          ) : (
            <ul className="list flex flex-col gap-px">
              {shown.map((m) => (
                <li key={m.id} className="bg-panel flex items-center gap-3 px-3 py-2.5">
                  <span className="num text-muted text-meta w-24 shrink-0">
                    {m.startTime}–{m.endTime}
                  </span>
                  <Dot color={ACCENT_VAR[m.course.accent]} />
                  <span className="num text-meta font-medium">{m.course.code}</span>
                  <span className="text-ink-dim text-meta">
                    {MEETING_LABEL[m.meeting.kind]}
                  </span>
                  <span className="num text-faint text-meta ml-auto">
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
              <Link href="/board" className="num text-muted hover:text-ink text-meta">
                board →
              </Link>
            }
          >
            Next up
          </SectionLabel>
          {s.upcoming.length === 0 ? (
            <Empty>Nothing with a due date. Add something on the board.</Empty>
          ) : (
            <ul className="list flex flex-col gap-px">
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
                    <span className="text-body min-w-0 flex-1 truncate">{t.title}</span>
                    {course && (
                      <span className="num text-faint text-micro hidden sm:inline">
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
            <Link href="/courses" className="num text-muted hover:text-ink text-meta">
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
                className="panel panel-lift flex flex-col gap-3 p-4"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="num text-base font-semibold" style={{ color }}>
                    {c.code}
                  </span>
                  <span className="num text-muted text-meta">{pct}%</span>
                </div>
                <p className="text-ink-dim text-meta leading-snug">{c.title}</p>
                <Meter value={pct} color={color} />
                <p className="num text-faint text-micro">
                  {next ? `Next: ${next.title}` : "Nothing scheduled"}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <TaskEditor
        draft={draft}
        onClose={() => setDraft(null)}
        courses={s.courses}
        labels={s.labels}
        semesterId={s.semester.id}
        allTasks={s.tasks}
      />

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
                  <span className="text-body">{t.title}</span>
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
