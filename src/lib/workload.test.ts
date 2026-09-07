import { describe, expect, it } from "vitest";
import {
  completionByCourse,
  estimateAccuracy,
  workloadByWeek,
  type Week,
} from "./workload";
import type { Course, FocusSession, Task } from "@/lib/types";

const WEEKS: Week[] = [
  { weekNumber: 1, start: "2026-10-05", end: "2026-10-11", isBreak: false },
  { weekNumber: 2, start: "2026-10-12", end: "2026-10-18", isBreak: false },
  { weekNumber: 0, start: "2026-10-26", end: "2026-11-01", isBreak: true },
];

function task(p: Partial<Task>): Task {
  return {
    id: "t",
    semesterId: "s",
    title: "t",
    status: "todo",
    priority: "medium",
    actualMinutes: 0,
    labelIds: [],
    position: 0,
    ...p,
  };
}

describe("workloadByWeek", () => {
  it("buckets estimated hours into the week a task is due, split by course", () => {
    const rows = workloadByWeek(WEEKS, [
      task({
        id: "a",
        courseId: "c1",
        dueAt: "2026-10-14T23:59:00.000Z",
        estimatedMinutes: 120,
      }),
      task({
        id: "b",
        courseId: "c1",
        dueAt: "2026-10-15T23:59:00.000Z",
        estimatedMinutes: 60,
      }),
      task({
        id: "c",
        courseId: "c2",
        dueAt: "2026-10-15T23:59:00.000Z",
        estimatedMinutes: 90,
      }),
    ]);
    expect(rows[1].byCourse).toEqual({ c1: 3, c2: 1.5 });
    expect(rows[1].total).toBe(4.5);
    expect(rows[0].total).toBe(0);
  });

  it("labels a non-teaching week by date rather than reusing one tick", () => {
    // Every break used to render as "RW", so reading week and the December
    // closures were indistinguishable on the axis.
    expect(workloadByWeek(WEEKS, []).map((r) => r.label)).toEqual(["W1", "W2", "26 Oct"]);
  });

  it("ignores tasks with no due date or no estimate", () => {
    const rows = workloadByWeek(WEEKS, [
      task({ id: "a", courseId: "c1", estimatedMinutes: 120 }),
      task({ id: "b", courseId: "c1", dueAt: "2026-10-14T23:59:00.000Z" }),
    ]);
    expect(rows.every((r) => r.total === 0)).toBe(true);
  });

  it("drops work due outside the weeks it was given rather than misfiling it", () => {
    // 22 Oct falls in the gap between W2 and the reading week row.
    const rows = workloadByWeek(WEEKS, [
      task({
        id: "a",
        courseId: "c1",
        dueAt: "2026-10-22T23:59:00.000Z",
        estimatedMinutes: 120,
      }),
    ]);
    expect(rows.reduce((n, r) => n + r.total, 0)).toBe(0);
  });

  it("sums logged focus hours into the week the session started", () => {
    const sessions: FocusSession[] = [
      {
        id: "f1",
        startedAt: "2026-10-13T18:00:00.000Z",
        endedAt: "2026-10-13T19:30:00.000Z",
        durationSeconds: 5400,
      },
      {
        id: "f2",
        startedAt: "2026-10-14T18:00:00.000Z",
        endedAt: "2026-10-14T18:30:00.000Z",
        durationSeconds: 1800,
      },
    ];
    expect(workloadByWeek(WEEKS, [], sessions)[1].logged).toBe(2);
  });
});

describe("completionByCourse", () => {
  const courses: Course[] = [
    {
      id: "c1",
      semesterId: "s",
      code: "CSC488",
      title: "Compilers",
      accent: "cobalt",
      credits: 0.5,
    },
    {
      id: "c2",
      semesterId: "s",
      code: "ECE344",
      title: "OS",
      accent: "ember",
      credits: 0.5,
    },
  ];

  it("counts done against total per course", () => {
    const r = completionByCourse(courses, [
      task({ id: "a", courseId: "c1", status: "done" }),
      task({ id: "b", courseId: "c1", status: "todo" }),
      task({ id: "c", courseId: "c1", status: "todo" }),
      task({ id: "d", courseId: "c2", status: "done" }),
    ]);
    expect(r[0].pct).toBe(33);
    expect(r[1].pct).toBe(100);
  });

  it("reports 0 rather than dividing by zero for a course with no tasks", () => {
    expect(completionByCourse(courses, [])[0].pct).toBe(0);
  });
});

describe("estimateAccuracy", () => {
  it("compares logged against estimated for finished work only", () => {
    const r = estimateAccuracy([
      task({ id: "a", status: "done", estimatedMinutes: 100, actualMinutes: 150 }),
      task({ id: "b", status: "todo", estimatedMinutes: 999, actualMinutes: 999 }),
    ]);
    expect(r.ratio).toBe(1.5);
  });

  it("returns null when there is nothing to compare", () => {
    expect(estimateAccuracy([]).ratio).toBeNull();
  });
});
