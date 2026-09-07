"use client";

import { useEffect, useState } from "react";
import { useIsClient } from "@/hooks/use-client";
import { useCollection, usePut } from "@/hooks/use-data";
import { clock, elapsedSeconds, FOCUS_LENGTHS, useFocus } from "@/lib/focus-store";
import { Select } from "@/components/ui/form";
import { newId } from "@/lib/id";
import { ACCENT_VAR, cn } from "@/lib/ui";
import type { Task } from "@/lib/types";

const R = 15;
const CIRC = 2 * Math.PI * R;

/**
 * Floating Pomodoro. Sessions under a minute are discarded rather than
 * written — a stray click shouldn't end up in the hours chart.
 */
export function FocusTimer() {
  const focus = useFocus();
  const tasks = useCollection("tasks");
  const courses = useCollection("courses");
  const putSession = usePut("focusSessions");
  const putTask = usePut("tasks");

  const mounted = useIsClient();
  const [, tick] = useState(0);

  // One interval for the whole widget, only while a run is live.
  useEffect(() => {
    if (!focus.runningSince) return;
    const id = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [focus.runningSince]);

  if (!mounted) return null;

  const open = focus.open;
  const elapsed = elapsedSeconds(focus);
  const target = FOCUS_LENGTHS[focus.mode];
  const remaining = target - elapsed;
  const frac = Math.min(elapsed / target, 1);
  const over = remaining < 0;

  const taskList = (tasks.data ?? []).filter((t) => t.status !== "done");
  const active = taskList.find((t) => t.id === focus.taskId);
  const course = active?.courseId
    ? (courses.data ?? []).find((c) => c.id === active.courseId)
    : undefined;
  const accent = course ? ACCENT_VAR[course.accent] : "var(--info)";

  async function commit(): Promise<void> {
    const seconds = elapsedSeconds(useFocus.getState());
    const taskId = useFocus.getState().taskId;
    const mode = useFocus.getState().mode;
    focus.finish();

    if (seconds < 60 || mode !== "work") return;

    const endedAt = new Date();
    await putSession.mutateAsync({
      id: newId("focus"),
      taskId,
      startedAt: new Date(endedAt.getTime() - seconds * 1000).toISOString(),
      endedAt: endedAt.toISOString(),
      durationSeconds: seconds,
    });

    const task = (tasks.data ?? []).find((t) => t.id === taskId);
    if (task) {
      const next: Task = {
        ...task,
        actualMinutes: (task.actualMinutes || 0) + Math.round(seconds / 60),
      };
      await putTask.mutateAsync(next);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => focus.setOpen(true)}
        className="num border-line text-muted hover:border-line-strong hover:text-ink fixed right-5 bottom-5 z-40 rounded-full border bg-[#0a1729] px-3.5 py-2 text-[11px] tracking-wide transition-colors"
        aria-label="Open focus timer"
      >
        ◷ Focus
      </button>
    );
  }

  return (
    <aside className="border-line-strong fixed right-5 bottom-5 z-40 w-[268px] rounded-[8px] border bg-[#0a1729] p-3.5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-1">
          {(["work", "break"] as const).map((m) => (
            <button
              key={m}
              onClick={() => focus.setMode(m)}
              className={cn(
                "label rounded-[3px] px-1.5 py-0.5 transition-colors",
                focus.mode === m
                  ? "text-ink bg-[rgba(255,255,255,0.08)]"
                  : "text-faint hover:text-muted",
              )}
            >
              {m === "work" ? "Focus" : "Break"}
            </button>
          ))}
        </div>
        <button
          onClick={() => focus.setOpen(false)}
          className="text-faint hover:text-ink text-[13px] leading-none transition-colors"
          aria-label="Minimise focus timer"
        >
          &minus;
        </button>
      </div>

      <div className="flex items-center gap-3.5">
        <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">
          <circle
            cx="19"
            cy="19"
            r={R}
            fill="none"
            stroke="var(--track)"
            strokeWidth="2.5"
          />
          <circle
            cx="19"
            cy="19"
            r={R}
            fill="none"
            stroke={over ? "var(--warn)" : accent}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - frac)}
            transform="rotate(-90 19 19)"
            className="transition-[stroke-dashoffset] duration-1000 ease-linear"
          />
        </svg>
        <div className="min-w-0 flex-1">
          <p
            className="num text-[22px] leading-none font-semibold tabular-nums"
            style={{ color: over ? "var(--warn)" : "var(--ink)" }}
          >
            {clock(remaining)}
          </p>
          <p className="text-muted mt-1 truncate text-[11px]">
            {active ? active.title : "No task attached"}
          </p>
        </div>
      </div>

      <div className="mt-3">
        <Select
          value={focus.taskId ?? ""}
          onChange={(e) => focus.attach(e.target.value || undefined)}
          options={[
            { value: "", label: "No task" },
            ...taskList.map((t) => ({ value: t.id, label: t.title })),
          ]}
        />
      </div>

      <div className="mt-3 flex items-center gap-2">
        {focus.runningSince ? (
          <button onClick={focus.pause} className="focus-btn flex-1">
            Pause
          </button>
        ) : (
          <button
            onClick={() => (elapsed > 0 ? focus.resume() : focus.start(focus.taskId))}
            className="focus-btn focus-btn-primary flex-1"
          >
            {elapsed > 0 ? "Resume" : "Start"}
          </button>
        )}
        <button
          onClick={commit}
          disabled={elapsed < 1}
          className="focus-btn flex-1 disabled:opacity-35"
        >
          Log &amp; stop
        </button>
      </div>

      <p className="text-faint mt-2.5 text-[10.5px]">
        {elapsed >= 60
          ? `${Math.round(elapsed / 60)} min will be logged${active ? ` to ${active.title}` : ""}.`
          : "Sessions under a minute aren't logged."}
      </p>
    </aside>
  );
}
