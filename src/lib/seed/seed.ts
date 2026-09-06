import type {
  Assessment,
  Course,
  CourseMeeting,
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
  { id: "mtg-1", courseId: "course-1", kind: "lecture", dayOfWeek: 1, startTime: "10:00", endTime: "12:00", location: "BA 1170" },
  { id: "mtg-2", courseId: "course-1", kind: "lecture", dayOfWeek: 3, startTime: "10:00", endTime: "12:00", location: "BA 1170" },
  { id: "mtg-3", courseId: "course-1", kind: "tutorial", dayOfWeek: 5, startTime: "11:00", endTime: "12:00", location: "BA 2145" },
  { id: "mtg-4", courseId: "course-2", kind: "lecture", dayOfWeek: 2, startTime: "13:00", endTime: "15:00", location: "SF 1105" },
  { id: "mtg-5", courseId: "course-2", kind: "lab", dayOfWeek: 3, startTime: "14:00", endTime: "17:00", location: "SF 2102" },
  { id: "mtg-6", courseId: "course-2", kind: "ta_hours", dayOfWeek: 4, startTime: "13:00", endTime: "14:00", location: "BA 3200" },
  { id: "mtg-7", courseId: "course-3", kind: "lecture", dayOfWeek: 2, startTime: "09:00", endTime: "10:00", location: "MP 203" },
  { id: "mtg-8", courseId: "course-3", kind: "lecture", dayOfWeek: 4, startTime: "09:00", endTime: "10:00", location: "MP 203" },
];

export const SEED_LABELS: Label[] = [
  { id: "label-1", semesterId: S, name: "assignment", accent: "cobalt" },
  { id: "label-2", semesterId: S, name: "reading", accent: "moss" },
  { id: "label-3", semesterId: S, name: "lab", accent: "ember" },
  { id: "label-4", semesterId: S, name: "exam prep", accent: "magenta" },
  { id: "label-5", semesterId: S, name: "admin", accent: "slate" },
];

export const SEED_ASSESSMENTS: Assessment[] = [
  { id: "as-1", courseId: "course-1", title: "Assignment 1 — Scanner", kind: "assignment", weight: 10, dueAt: "2026-09-25T23:59:00.000Z", gradeEarned: 88, gradeMax: 100 },
  { id: "as-2", courseId: "course-1", title: "Assignment 2 — Parser", kind: "assignment", weight: 15, dueAt: "2026-10-23T23:59:00.000Z" },
  { id: "as-3", courseId: "course-1", title: "Midterm", kind: "midterm", weight: 25, dueAt: "2026-11-05T18:00:00.000Z" },
  { id: "as-4", courseId: "course-1", title: "Final exam", kind: "final", weight: 50 },
  { id: "as-5", courseId: "course-2", title: "Lab 1 — System calls", kind: "lab", weight: 8, dueAt: "2026-09-30T23:59:00.000Z", gradeEarned: 92, gradeMax: 100 },
  { id: "as-6", courseId: "course-2", title: "Lab 2 — Scheduler", kind: "lab", weight: 12, dueAt: "2026-10-28T23:59:00.000Z" },
  { id: "as-7", courseId: "course-2", title: "Midterm", kind: "midterm", weight: 30, dueAt: "2026-11-03T18:00:00.000Z" },
  { id: "as-8", courseId: "course-2", title: "Final exam", kind: "final", weight: 50 },
  { id: "as-9", courseId: "course-3", title: "Problem sets (best 8 of 10)", kind: "assignment", weight: 20, gradeEarned: 17, gradeMax: 20 },
  { id: "as-10", courseId: "course-3", title: "Term test", kind: "midterm", weight: 30, dueAt: "2026-10-20T18:00:00.000Z" },
  { id: "as-11", courseId: "course-3", title: "Final exam", kind: "final", weight: 50 },
];

export const SEED_TASKS: Task[] = [
  { id: "task-1", semesterId: S, courseId: "course-1", title: "A2 — Lexer + Parser", status: "in_progress", priority: "high", startAt: "2026-10-20T12:00:00.000Z", dueAt: "2026-10-23T23:59:00.000Z", estimatedMinutes: 480, actualMinutes: 195, labelIds: ["label-1"], position: 1000 },
  { id: "task-2", semesterId: S, courseId: "course-2", title: "Lab 2 — Scheduler", status: "in_progress", priority: "high", startAt: "2026-10-21T12:00:00.000Z", dueAt: "2026-10-28T23:59:00.000Z", estimatedMinutes: 360, actualMinutes: 90, labelIds: ["label-3"], position: 2000 },
  { id: "task-3", semesterId: S, courseId: "course-3", title: "Problem Set 4", status: "todo", priority: "medium", startAt: "2026-10-26T12:00:00.000Z", dueAt: "2026-10-30T23:59:00.000Z", estimatedMinutes: 180, actualMinutes: 0, labelIds: ["label-1"], position: 3000 },
  { id: "task-4", semesterId: S, courseId: "course-1", title: "Read Dragon Book ch. 4", status: "todo", priority: "low", dueAt: "2026-10-22T23:59:00.000Z", estimatedMinutes: 120, actualMinutes: 0, labelIds: ["label-2"], position: 4000 },
  { id: "task-5", semesterId: S, courseId: "course-2", title: "Review scheduling lecture notes", status: "backlog", priority: "low", estimatedMinutes: 60, actualMinutes: 0, labelIds: ["label-4"], position: 5000 },
  { id: "task-6", semesterId: S, courseId: "course-3", title: "Term test — revision", status: "todo", priority: "high", startAt: "2026-10-15T12:00:00.000Z", dueAt: "2026-10-20T18:00:00.000Z", estimatedMinutes: 300, actualMinutes: 45, labelIds: ["label-4"], position: 6000 },
  { id: "task-7", semesterId: S, courseId: "course-2", title: "Lab 1 — System calls", status: "done", priority: "medium", dueAt: "2026-09-30T23:59:00.000Z", estimatedMinutes: 300, actualMinutes: 320, labelIds: ["label-3"], position: 7000, completedAt: "2026-09-30T20:10:00.000Z" },
  { id: "task-8", semesterId: S, courseId: "course-1", title: "A1 — Scanner", status: "done", priority: "high", dueAt: "2026-09-25T23:59:00.000Z", estimatedMinutes: 420, actualMinutes: 455, labelIds: ["label-1"], position: 8000, completedAt: "2026-09-25T22:40:00.000Z" },
  { id: "task-9", semesterId: S, title: "Book TA office hours for A2", status: "backlog", priority: "medium", estimatedMinutes: 15, actualMinutes: 0, labelIds: ["label-5"], position: 9000 },
];

export const SEED_RESOURCES: Resource[] = [
  { id: "res-1", courseId: "course-1", kind: "slides", title: "Week 1 — Lexical analysis", isDone: true },
  { id: "res-2", courseId: "course-1", kind: "reading", title: "Dragon Book ch. 3", isDone: true },
  { id: "res-3", courseId: "course-1", kind: "tutorial", title: "Tutorial 1 — regex to NFA", isDone: true },
  { id: "res-4", courseId: "course-2", kind: "slides", title: "Week 1 — Processes", isDone: true },
  { id: "res-5", courseId: "course-2", kind: "recording", title: "Lecture 1 recording", isDone: false },
  { id: "res-6", courseId: "course-3", kind: "reading", title: "Ahlfors ch. 2", isDone: false },
];
