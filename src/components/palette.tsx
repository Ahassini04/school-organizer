"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { useCollection, usePut } from "@/hooks/use-data";
import { useSemester } from "@/hooks/use-semester";
import { parseQuickTask } from "@/lib/quick-parse";
import { atTime, fmt, nowInToronto, toISODate } from "@/lib/calendar/time";
import { newId, positionAfter } from "@/lib/id";
import { useFocus } from "@/lib/focus-store";
import { ACCENT_VAR, hours, PRIORITY_LABEL } from "@/lib/ui";
import type { Task } from "@/lib/types";

/** Lets the header button open the palette without lifting its state. */
export const PALETTE_EVENT = "deep-field:palette";

export function openPalette() {
  window.dispatchEvent(new Event(PALETTE_EVENT));
}

const ROUTES = [
  { href: "/", label: "Overview" },
  { href: "/calendar", label: "Calendar" },
  { href: "/board", label: "Board" },
  { href: "/timeline", label: "Timeline" },
  { href: "/courses", label: "Courses" },
  { href: "/grades", label: "Grades" },
  { href: "/settings", label: "Settings" },
];

/**
 * ⌘K. Two jobs: get anywhere in one keystroke, and capture a task without
 * leaving the page you're on — the parser in lib/quick-parse.ts turns
 * "a3 parser @csc488 fri 6h !high" into a real row.
 */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const s = useSemester();
  const tasks = useCollection("tasks");
  const putTask = usePut("tasks");
  const startFocus = useFocus((f) => f.start);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    }
    function onOpen() {
      setOpen(true);
    }
    document.addEventListener("keydown", onKey);
    window.addEventListener(PALETTE_EVENT, onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(PALETTE_EVENT, onOpen);
    };
  }, []);

  const today = toISODate(nowInToronto());

  const draft = useMemo(
    () => parseQuickTask(query, today, s.courses, s.labels),
    [query, today, s.courses, s.labels],
  );

  function run(fn: () => void) {
    fn();
    setOpen(false);
    setQuery("");
  }

  function createTask() {
    if (!draft.title) return;
    const task: Task = {
      id: newId("task"),
      semesterId: s.semester.id,
      courseId: draft.courseId,
      title: draft.title,
      status: "todo",
      priority: draft.priority,
      dueAt: draft.dueDate ? atTime(draft.dueDate, "23:59").toISOString() : undefined,
      estimatedMinutes: draft.estimatedMinutes,
      actualMinutes: 0,
      labelIds: draft.labelIds,
      position: positionAfter((tasks.data ?? []).map((t) => t.position)),
    };
    run(() => {
      putTask.mutate(task);
      router.push("/board");
    });
  }

  const openTasks = (tasks.data ?? []).filter((t) => t.status !== "done");
  const draftCourse = draft.courseId
    ? s.courses.find((c) => c.id === draft.courseId)
    : undefined;

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Command palette"
      shouldFilter
      overlayClassName="fixed inset-0 z-50 bg-[rgba(2,7,14,0.72)] backdrop-blur-[2px]"
      contentClassName="glass-menu fixed top-[15vh] left-1/2 z-50 w-[calc(100vw-2rem)] max-w-[560px] -translate-x-1/2 overflow-hidden rounded-[12px] data-[state=open]:animate-[pop_.16s_cubic-bezier(.2,.9,.3,1)]"
    >
      <Command.Input
        value={query}
        onValueChange={setQuery}
        placeholder="Search, or type a task —  a3 parser @csc488 fri 6h !high"
        className="border-line text-ink placeholder:text-faint w-full border-b bg-transparent px-4 py-3.5 text-base focus:outline-none"
      />

      <Command.List className="max-h-[52vh] overflow-y-auto p-2">
        <Command.Empty className="text-faint text-meta px-3 py-6 text-center">
          Nothing matches. Keep typing to create it as a task.
        </Command.Empty>

        {draft.title && (
          <Command.Group
            heading="Create"
            className="[&_[cmdk-group-heading]]:label [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-1.5 [&_[cmdk-group-heading]]:pb-1"
          >
            <Command.Item
              value={`create ${query}`}
              onSelect={createTask}
              className="pal-item"
            >
              <span className="text-muted">+</span>
              <span className="min-w-0 flex-1 truncate">{draft.title}</span>
              <span className="num text-muted text-micro flex shrink-0 items-center gap-2">
                {draftCourse && (
                  <span style={{ color: ACCENT_VAR[draftCourse.accent] }}>
                    {draftCourse.code}
                  </span>
                )}
                {draft.dueDate && <span>{fmt.full(draft.dueDate)}</span>}
                {draft.estimatedMinutes && <span>{hours(draft.estimatedMinutes)}</span>}
                {draft.priority !== "medium" && (
                  <span>{PRIORITY_LABEL[draft.priority]}</span>
                )}
              </span>
            </Command.Item>
          </Command.Group>
        )}

        <Command.Group
          heading="Go to"
          className="[&_[cmdk-group-heading]]:label [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1"
        >
          {ROUTES.map((r) => (
            <Command.Item
              key={r.href}
              value={`go ${r.label}`}
              onSelect={() => run(() => router.push(r.href))}
              className="pal-item"
            >
              <span className="text-faint">→</span>
              {r.label}
            </Command.Item>
          ))}
        </Command.Group>

        {s.courses.length > 0 && (
          <Command.Group
            heading="Courses"
            className="[&_[cmdk-group-heading]]:label [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1"
          >
            {s.courses.map((c) => (
              <Command.Item
                key={c.id}
                value={`course ${c.code} ${c.title}`}
                onSelect={() => run(() => router.push(`/courses?c=${c.id}`))}
                className="pal-item"
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: ACCENT_VAR[c.accent] }}
                />
                <span className="num">{c.code}</span>
                <span className="text-muted truncate">{c.title}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {openTasks.length > 0 && (
          <Command.Group
            heading="Focus on"
            className="[&_[cmdk-group-heading]]:label [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1"
          >
            {openTasks.slice(0, 12).map((t) => (
              <Command.Item
                key={t.id}
                value={`focus ${t.title}`}
                onSelect={() => run(() => startFocus(t.id))}
                className="pal-item"
              >
                <span className="text-faint">◷</span>
                <span className="min-w-0 flex-1 truncate">{t.title}</span>
                {t.dueAt && (
                  <span className="num text-muted text-micro shrink-0">
                    {fmt.full(toISODate(new Date(t.dueAt)))}
                  </span>
                )}
              </Command.Item>
            ))}
          </Command.Group>
        )}
      </Command.List>

      <div className="num border-line text-faint text-micro flex items-center justify-between border-t px-4 py-2">
        <span>↑↓ move · ↵ select · esc close</span>
        <span>@course · #label · !priority · 3h · friday</span>
      </div>
    </Command.Dialog>
  );
}
