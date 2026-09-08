import { describe, expect, it } from "vitest";
import { completionByCourse } from "./completion";
import type { Assessment, Course, Task } from "@/lib/types";

const COURSES: Course[] = [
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

function a(p: Partial<Assessment> & { id: string; courseId: string }): Assessment {
  return { title: p.id, kind: "assignment", weight: 10, ...p };
}
function t(p: Partial<Task> & { id: string }): Task {
  return {
    semesterId: "s",
    title: p.id,
    status: "todo",
    priority: "medium",
    actualMinutes: 0,
    labelIds: [],
    position: 0,
    ...p,
  };
}

describe("completionByCourse", () => {
  it("reports graded weight as a share of assessed weight", () => {
    const r = completionByCourse(
      COURSES,
      [
        a({ id: "x", courseId: "c1", weight: 30, gradeEarned: 80, gradeMax: 100 }),
        a({ id: "y", courseId: "c1", weight: 70 }),
      ],
      [],
    );
    expect(r[0]).toMatchObject({ graded: 30, gradedWeight: 30, totalWeight: 100 });
  });

  it("counts a mark of zero as graded", () => {
    // `if (a.gradeEarned)` would drop a zero and quietly overstate what is left.
    const r = completionByCourse(
      COURSES,
      [a({ id: "x", courseId: "c1", weight: 40, gradeEarned: 0, gradeMax: 100 })],
      [],
    );
    expect(r[0].graded).toBe(100);
  });

  it("reports work separately from grade, since they diverge", () => {
    const r = completionByCourse(
      COURSES,
      [a({ id: "x", courseId: "c1", weight: 100 })],
      [
        t({ id: "1", courseId: "c1", status: "done" }),
        t({ id: "2", courseId: "c1", status: "done" }),
        t({ id: "3", courseId: "c1", status: "todo" }),
      ],
    );
    expect(r[0].graded).toBe(0);
    expect(r[0].work).toBe(67);
    expect(r[0].done).toBe(2);
  });

  it("returns zeroes rather than dividing by zero for an empty course", () => {
    const r = completionByCourse(COURSES, [], []);
    expect(r[1]).toMatchObject({ graded: 0, work: 0, tasks: 0, totalWeight: 0 });
  });

  it("ignores rows belonging to another course", () => {
    const r = completionByCourse(
      COURSES,
      [a({ id: "x", courseId: "c2", weight: 50, gradeEarned: 90, gradeMax: 100 })],
      [t({ id: "1", courseId: "c2", status: "done" })],
    );
    expect(r[0]).toMatchObject({ totalWeight: 0, tasks: 0 });
    expect(r[1]).toMatchObject({ graded: 100, work: 100 });
  });
});
