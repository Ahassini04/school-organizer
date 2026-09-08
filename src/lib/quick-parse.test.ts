import { describe, expect, it } from "vitest";
import { parseQuickTask } from "./quick-parse";
import type { Course, Label } from "@/lib/types";

// Tue 13 Oct 2026 — mid-term, and a Tuesday, so weekday maths is unambiguous.
const TODAY = "2026-10-13";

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
    title: "Operating Systems",
    accent: "ember",
    credits: 0.5,
  },
];

const LABELS: Label[] = [
  { id: "l1", semesterId: "s", name: "assignment", accent: "cobalt" },
  { id: "l2", semesterId: "s", name: "exam prep", accent: "ember" },
];

const parse = (s: string) => parseQuickTask(s, TODAY, COURSES, LABELS);

describe("parseQuickTask", () => {
  it("keeps a bare sentence as the title", () => {
    const r = parse("write the project proposal");
    expect(r.title).toBe("write the project proposal");
    expect(r.dueDate).toBeUndefined();
    expect(r.priority).toBe("medium");
  });

  it("pulls out every token and leaves a clean title", () => {
    const r = parse("A3 code generation @csc488 fri !high #assignment");
    expect(r.title).toBe("A3 code generation");
    expect(r.courseId).toBe("c1");
    expect(r.dueDate).toBe("2026-10-16"); // the coming Friday
    expect(r.priority).toBe("high");
    expect(r.labelIds).toEqual(["l1"]);
  });

  it("treats a weekday as the next future one, never today", () => {
    // TODAY is a Tuesday; "tue" must mean next week, not zero days away.
    expect(parse("standup tue").dueDate).toBe("2026-10-20");
    expect(parse("essay next tue").dueDate).toBe("2026-10-27");
  });

  it("understands relative dates", () => {
    expect(parse("read ch4 today").dueDate).toBe("2026-10-13");
    expect(parse("read ch4 tomorrow").dueDate).toBe("2026-10-14");
    expect(parse("lab in 3 days").dueDate).toBe("2026-10-16");
    expect(parse("report in 2 weeks").dueDate).toBe("2026-10-27");
  });

  it("reads month/day either way round and an ISO date", () => {
    expect(parse("midterm oct 20").dueDate).toBe("2026-10-20");
    expect(parse("midterm 20 october").dueDate).toBe("2026-10-20");
    expect(parse("midterm 2026-11-05").dueDate).toBe("2026-11-05");
  });

  it("rolls a month/day well in the past into next year", () => {
    // January is behind us in October, so it means the coming January.
    expect(parse("deposit jan 5").dueDate).toBe("2027-01-05");
  });

  it("does not mistake ordinary words for weekdays or months", () => {
    const r = parse("fix the satellite marching order");
    expect(r.dueDate).toBeUndefined();
    expect(r.title).toBe("fix the satellite marching order");
  });

  it("leaves unknown @ and # tokens in the title rather than dropping them", () => {
    const r = parse("email @prof about #q4");
    expect(r.title).toBe("email @prof about #q4");
    expect(r.courseId).toBeUndefined();
    expect(r.labelIds).toEqual([]);
  });

  it("drops the 'due' connector but keeps the rest of the title", () => {
    const r = parse("quiz revision due friday");
    expect(r.title).toBe("quiz revision");
    expect(r.dueDate).toBe("2026-10-16");
  });

  it("leaves a duration in the title now that estimates are gone", () => {
    // "3h" used to be swallowed as an estimate; it is ordinary words now.
    expect(parse("lab 3h session mon").title).toBe("lab 3h session");
  });
});
