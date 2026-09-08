import type {
  Assessment,
  Course,
  CourseMeeting,
  FocusSession,
  Label,
  Resource,
  Task,
} from "@/lib/types";
import { FALL_2026_SEMESTER } from "./uoft-fall-2026";

const S = FALL_2026_SEMESTER.id;

/**
 * Placeholder courses. Replace the codes, titles and meeting times in
 * Settings once your real timetable is out -- nothing below is load-bearing.
 */
// ---- tiny builders, declared before use: the `let` counters below are in
// the temporal dead zone until evaluated, and the arrays call these at
// module load. ----

let seq = 0;
function t(
  title: string,
  courseId: string | undefined,
  status: Task["status"],
  priority: Task["priority"],
  start: string,
  due: string,
  estimate: number,
  actual: number,
  labelIds: string[],
): Task {
  seq += 1;
  return {
    id: `task-${seq}`,
    semesterId: S,
    courseId,
    title,
    status,
    priority,
    startAt: start ? `${start}T13:00:00.000Z` : undefined,
    dueAt: due ? `${due}T03:59:00.000Z` : undefined,
    estimatedMinutes: estimate,
    actualMinutes: actual,
    labelIds,
    position: seq * 1000,
    completedAt: status === "done" && due ? `${due}T02:10:00.000Z` : undefined,
  };
}

/**
 * Mondays of the Fall 2026 teaching weeks. Materials are filed against these
 * so the course matrix has rows to sit in; week 8 is missing on purpose,
 * because 26 Oct is reading week.
 */
const WEEK: Record<number, string> = {
  1: "2026-09-07",
  2: "2026-09-14",
  3: "2026-09-21",
  4: "2026-09-28",
  5: "2026-10-05",
  6: "2026-10-12",
  7: "2026-10-19",
  8: "2026-11-02",
  9: "2026-11-09",
  10: "2026-11-16",
  11: "2026-11-23",
  12: "2026-11-30",
  13: "2026-12-07",
};

let rseq = 0;
function r(
  courseId: string,
  kind: Resource["kind"],
  title: string,
  isDone: boolean,
  week?: number,
  url?: string,
): Resource {
  rseq += 1;
  return {
    id: `res-${rseq}`,
    courseId,
    kind,
    title,
    isDone,
    weekId: week ? WEEK[week] : undefined,
    url,
  };
}

let fseq = 0;
function f(date: string, minutes: number): FocusSession {
  fseq += 1;
  return {
    id: `focus-${fseq}`,
    startedAt: `${date}T18:00:00.000Z`,
    endedAt: `${date}T${18 + Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:00.000Z`,
    durationSeconds: minutes * 60,
  };
}

export const SEED_COURSES: Course[] = [
  {
    id: "course-1",
    semesterId: S,
    code: "CSC488",
    title: "Compilers & Interpreters",
    instructor: "TBD",
    accent: "cobalt",
    credits: 0.5,
  },
  {
    id: "course-2",
    semesterId: S,
    code: "ECE344",
    title: "Operating Systems",
    instructor: "TBD",
    accent: "ember",
    credits: 0.5,
  },
  {
    id: "course-3",
    semesterId: S,
    code: "MAT389",
    title: "Complex Analysis",
    instructor: "TBD",
    accent: "citrus",
    credits: 0.5,
  },
];

export const SEED_MEETINGS: CourseMeeting[] = [
  {
    id: "mtg-1",
    courseId: "course-1",
    kind: "lecture",
    dayOfWeek: 1,
    startTime: "10:00",
    endTime: "12:00",
    location: "BA 1170",
  },
  {
    id: "mtg-2",
    courseId: "course-1",
    kind: "lecture",
    dayOfWeek: 3,
    startTime: "10:00",
    endTime: "12:00",
    location: "BA 1170",
  },
  {
    id: "mtg-3",
    courseId: "course-1",
    kind: "tutorial",
    dayOfWeek: 5,
    startTime: "11:00",
    endTime: "12:00",
    location: "BA 2145",
  },
  {
    id: "mtg-4",
    courseId: "course-2",
    kind: "lecture",
    dayOfWeek: 2,
    startTime: "13:00",
    endTime: "15:00",
    location: "SF 1105",
  },
  {
    id: "mtg-5",
    courseId: "course-2",
    kind: "lab",
    dayOfWeek: 3,
    startTime: "14:00",
    endTime: "17:00",
    location: "SF 2102",
  },
  {
    id: "mtg-6",
    courseId: "course-2",
    kind: "ta_hours",
    dayOfWeek: 4,
    startTime: "13:00",
    endTime: "14:00",
    location: "BA 3200",
  },
  {
    id: "mtg-7",
    courseId: "course-3",
    kind: "lecture",
    dayOfWeek: 2,
    startTime: "09:00",
    endTime: "10:00",
    location: "MP 203",
  },
  {
    id: "mtg-8",
    courseId: "course-3",
    kind: "lecture",
    dayOfWeek: 4,
    startTime: "09:00",
    endTime: "10:00",
    location: "MP 203",
  },
];

export const SEED_LABELS: Label[] = [
  { id: "label-1", semesterId: S, name: "assignment", accent: "cobalt" },
  { id: "label-2", semesterId: S, name: "reading", accent: "moss" },
  { id: "label-3", semesterId: S, name: "lab", accent: "ember" },
  { id: "label-4", semesterId: S, name: "exam prep", accent: "magenta" },
  { id: "label-5", semesterId: S, name: "admin", accent: "slate" },
  { id: "label-6", semesterId: S, name: "group work", accent: "citrus" },
  { id: "label-7", semesterId: S, name: "office hours", accent: "slate" },
];

export const SEED_ASSESSMENTS: Assessment[] = [
  {
    id: "as-1",
    courseId: "course-1",
    title: "Assignment 1 — Scanner",
    kind: "assignment",
    weight: 10,
    dueAt: "2026-09-25T23:59:00.000Z",
    gradeEarned: 88,
    gradeMax: 100,
  },
  {
    id: "as-2",
    courseId: "course-1",
    title: "Assignment 2 — Parser",
    kind: "assignment",
    weight: 15,
    dueAt: "2026-10-23T23:59:00.000Z",
  },
  {
    id: "as-3",
    courseId: "course-1",
    title: "Midterm",
    kind: "midterm",
    weight: 25,
    dueAt: "2026-11-05T18:00:00.000Z",
  },
  { id: "as-4", courseId: "course-1", title: "Final exam", kind: "final", weight: 50 },
  {
    id: "as-5",
    courseId: "course-2",
    title: "Lab 1 — System calls",
    kind: "lab",
    weight: 8,
    dueAt: "2026-09-30T23:59:00.000Z",
    gradeEarned: 92,
    gradeMax: 100,
  },
  {
    id: "as-6",
    courseId: "course-2",
    title: "Lab 2 — Scheduler",
    kind: "lab",
    weight: 12,
    dueAt: "2026-10-28T23:59:00.000Z",
  },
  {
    id: "as-7",
    courseId: "course-2",
    title: "Midterm",
    kind: "midterm",
    weight: 30,
    dueAt: "2026-11-03T18:00:00.000Z",
  },
  { id: "as-8", courseId: "course-2", title: "Final exam", kind: "final", weight: 50 },
  {
    id: "as-9",
    courseId: "course-3",
    title: "Problem sets (best 8 of 10)",
    kind: "assignment",
    weight: 20,
    gradeEarned: 17,
    gradeMax: 20,
  },
  {
    id: "as-10",
    courseId: "course-3",
    title: "Term test",
    kind: "midterm",
    weight: 30,
    dueAt: "2026-10-20T18:00:00.000Z",
  },
  { id: "as-11", courseId: "course-3", title: "Final exam", kind: "final", weight: 50 },
];

export const SEED_TASKS: Task[] = [
  // ---- done: weeks 1-6, so progress charts and focus history have shape ----
  t("A1 — Scanner", "course-1", "done", "high", "2026-09-14", "2026-09-25", 420, 455, [
    "label-1",
  ]),
  t(
    "Read Dragon Book ch. 1–3",
    "course-1",
    "done",
    "medium",
    "2026-09-08",
    "2026-09-18",
    180,
    150,
    ["label-2"],
  ),
  t(
    "Lab 1 — System calls",
    "course-2",
    "done",
    "medium",
    "2026-09-21",
    "2026-09-30",
    300,
    320,
    ["label-3"],
  ),
  t(
    "Set up xv6 toolchain",
    "course-2",
    "done",
    "low",
    "2026-09-09",
    "2026-09-11",
    60,
    95,
    ["label-5"],
  ),
  t("Problem Set 1", "course-3", "done", "medium", "2026-09-14", "2026-09-18", 150, 130, [
    "label-1",
  ]),
  t("Problem Set 2", "course-3", "done", "medium", "2026-09-21", "2026-09-25", 150, 165, [
    "label-1",
  ]),
  t("Problem Set 3", "course-3", "done", "medium", "2026-09-28", "2026-10-02", 150, 140, [
    "label-1",
  ]),
  t("Quiz 1 revision", "course-3", "done", "low", "2026-09-30", "2026-10-02", 90, 75, [
    "label-4",
  ]),

  // ---- in flight ----
  t(
    "A2 — Lexer + Parser",
    "course-1",
    "in_progress",
    "high",
    "2026-10-13",
    "2026-10-23",
    480,
    195,
    ["label-1"],
  ),
  t(
    "Lab 2 — Scheduler",
    "course-2",
    "in_progress",
    "high",
    "2026-10-19",
    "2026-10-28",
    360,
    90,
    ["label-3"],
  ),
  t(
    "Term test revision",
    "course-3",
    "in_progress",
    "high",
    "2026-10-14",
    "2026-10-20",
    300,
    45,
    ["label-4"],
  ),

  // ---- queued, spread across the middle of term ----
  t("Problem Set 4", "course-3", "todo", "medium", "2026-10-26", "2026-10-30", 180, 0, [
    "label-1",
  ]),
  t(
    "Read Dragon Book ch. 4",
    "course-1",
    "todo",
    "low",
    "2026-10-16",
    "2026-10-22",
    120,
    0,
    ["label-2"],
  ),
  t(
    "Midterm revision — compilers",
    "course-1",
    "todo",
    "high",
    "2026-10-29",
    "2026-11-05",
    420,
    0,
    ["label-4"],
  ),
  t(
    "Midterm revision — OS",
    "course-2",
    "todo",
    "high",
    "2026-10-27",
    "2026-11-03",
    400,
    0,
    ["label-4"],
  ),
  t(
    "Lab 3 — Virtual memory",
    "course-2",
    "todo",
    "medium",
    "2026-11-09",
    "2026-11-18",
    360,
    0,
    ["label-3"],
  ),
  t(
    "A3 — Code generation",
    "course-1",
    "todo",
    "high",
    "2026-11-09",
    "2026-11-20",
    540,
    0,
    ["label-1"],
  ),
  t("Problem Set 5", "course-3", "todo", "medium", "2026-11-02", "2026-11-06", 180, 0, [
    "label-1",
  ]),
  t("Problem Set 6", "course-3", "todo", "medium", "2026-11-16", "2026-11-20", 180, 0, [
    "label-1",
  ]),
  t(
    "Ahlfors ch. 4 — residues",
    "course-3",
    "todo",
    "low",
    "2026-11-09",
    "2026-11-15",
    150,
    0,
    ["label-2"],
  ),

  // ---- blocked, so the column isn't empty ----
  t(
    "A2 — waiting on TA clarification",
    "course-1",
    "blocked",
    "medium",
    "2026-10-19",
    "2026-10-21",
    30,
    0,
    ["label-7"],
  ),
  t(
    "Group project — pick a topic",
    "course-2",
    "blocked",
    "medium",
    "2026-11-02",
    "2026-11-09",
    90,
    0,
    ["label-6"],
  ),

  // ---- backlog: undated, so the board has depth without cluttering dates ----
  {
    ...t("Review scheduling lecture notes", "course-2", "backlog", "low", "", "", 60, 0, [
      "label-4",
    ]),
  },
  {
    ...t("Book TA office hours for A3", undefined, "backlog", "medium", "", "", 15, 0, [
      "label-5",
      "label-7",
    ]),
  },
  {
    ...t("Skim past final papers", "course-1", "backlog", "low", "", "", 120, 0, [
      "label-4",
    ]),
  },
  {
    ...t("Ask about Q4 on PS5", "course-3", "backlog", "low", "", "", 20, 0, ["label-7"]),
  },

  // ---- end of term ----
  t(
    "Final revision — compilers",
    "course-1",
    "todo",
    "high",
    "2026-12-01",
    "2026-12-14",
    720,
    0,
    ["label-4"],
  ),
  t(
    "Final revision — OS",
    "course-2",
    "todo",
    "high",
    "2026-12-01",
    "2026-12-11",
    720,
    0,
    ["label-4"],
  ),
  t(
    "Final revision — complex analysis",
    "course-3",
    "todo",
    "high",
    "2026-12-03",
    "2026-12-17",
    600,
    0,
    ["label-4"],
  ),
];

export const SEED_RESOURCES: Resource[] = [
  r("course-1", "slides", "Week 1 — Lexical analysis", true, 1),
  r("course-1", "tutorial", "Tutorial 1 — regex to NFA", true, 1),
  r("course-1", "reading", "Dragon Book ch. 1", true, 1),
  r("course-1", "slides", "Week 2 — Regular languages", true, 2),
  r("course-1", "tutorial", "Tutorial 2 — building a parse table", true, 2),
  r("course-1", "reading", "Dragon Book ch. 2–3", true, 2),
  r("course-1", "recording", "Lecture 3 recording", true, 2),
  r("course-1", "slides", "Week 3 — Context-free grammars", true, 3),
  r("course-1", "reading", "Dragon Book ch. 4", false, 3),
  r("course-1", "slides", "Week 4 — LR parsing", true, 4),
  r("course-1", "tutorial", "Tutorial 3 — AST construction", false, 4),
  r("course-1", "slides", "Week 5 — Semantic analysis", false, 5),
  r("course-1", "recording", "Lecture 8 recording", false, 5),
  r("course-1", "slides", "Week 6 — Type checking", false, 6),
  r("course-1", "reading", "Dragon Book ch. 6", false, 6),
  r("course-1", "link", "Course Quercus page", true, undefined, "https://q.utoronto.ca"),

  r("course-2", "slides", "Week 1 — Processes", true, 1),
  r("course-2", "reading", "OSTEP ch. 4", true, 1),
  r("course-2", "recording", "Lecture 1 recording", true, 1),
  r("course-2", "slides", "Week 2 — Threads & concurrency", true, 2),
  r("course-2", "tutorial", "Lab setup walkthrough", true, 2),
  r("course-2", "reading", "OSTEP ch. 5–6", true, 2),
  r("course-2", "slides", "Week 3 — Synchronisation", true, 3),
  r("course-2", "tutorial", "Tutorial — locks and condition variables", false, 3),
  r("course-2", "slides", "Week 4 — CPU scheduling", false, 4),
  r("course-2", "reading", "OSTEP ch. 7–9", false, 4),
  r("course-2", "slides", "Week 5 — Virtual memory", false, 5),
  r("course-2", "recording", "Lecture 7 recording", false, 5),
  r("course-2", "reading", "OSTEP ch. 26–28", false, 6),
  r(
    "course-2",
    "link",
    "xv6 source",
    true,
    undefined,
    "https://github.com/mit-pdos/xv6-riscv",
  ),

  r("course-3", "slides", "Week 1 — Complex numbers", true, 1),
  r("course-3", "reading", "Ahlfors ch. 1", true, 1),
  r("course-3", "slides", "Week 2 — Analytic functions", true, 2),
  r("course-3", "reading", "Ahlfors ch. 2", true, 2),
  r("course-3", "tutorial", "Tutorial — Cauchy–Riemann", true, 2),
  r("course-3", "slides", "Week 3 — Power series", true, 3),
  r("course-3", "reading", "Ahlfors ch. 3", true, 3),
  r("course-3", "slides", "Week 4 — Cauchy's theorem", true, 4),
  r("course-3", "tutorial", "Tutorial — contour integration", false, 4),
  r("course-3", "slides", "Week 5 — Residue calculus", false, 5),
  r("course-3", "reading", "Ahlfors ch. 4", false, 5),
  r("course-3", "slides", "Week 6 — Conformal mapping", false, 6),
];

/** A few weeks of logged focus, so the hours charts aren't flat. */
export const SEED_FOCUS: FocusSession[] = [
  f("2026-09-16", 95),
  f("2026-09-17", 60),
  f("2026-09-22", 120),
  f("2026-09-24", 75),
  f("2026-09-25", 140),
  f("2026-09-29", 90),
  f("2026-10-01", 110),
  f("2026-10-06", 80),
  f("2026-10-08", 55),
  f("2026-10-14", 130),
  f("2026-10-15", 70),
  f("2026-10-16", 45),
  f("2026-10-19", 95),
  f("2026-10-20", 60),
];
