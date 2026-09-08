/**
 * Domain model. These types are the single source of truth shared by the
 * IndexedDB adapter, the Supabase adapter, and every view.
 *
 * Dates: `YYYY-MM-DD` strings for whole-day concepts (term dates, holidays)
 * and ISO instants for anything with a time-of-day. All wall-clock reasoning
 * is anchored to America/Toronto -- see src/lib/calendar/time.ts.
 */

export type ISODate = string; // YYYY-MM-DD
export type ISOInstant = string; // 2026-09-08T14:00:00.000Z

export type Term = "fall" | "winter" | "summer";

export interface Semester {
  id: string;
  name: string;
  term: Term;
  year: number;
  startDate: ISODate;
  endDate: ISODate;
  isActive: boolean;
}

/** Accent keys resolve to CSS custom properties, so themes can restyle them. */
export type AccentKey = "citrus" | "cobalt" | "magenta" | "moss" | "ember" | "slate";

export interface Course {
  id: string;
  semesterId: string;
  code: string;
  title: string;
  instructor?: string;
  accent: AccentKey;
  credits: number;
  quercusUrl?: string;
}

export type MeetingKind = "lecture" | "tutorial" | "lab" | "ta_hours" | "office_hours";

export interface CourseMeeting {
  id: string;
  courseId: string;
  kind: MeetingKind;
  /** 0 = Sunday .. 6 = Saturday */
  dayOfWeek: number;
  startTime: string; // HH:mm local
  endTime: string; // HH:mm local
  location?: string;
}

export type AcademicEventKind =
  "holiday" | "reading_week" | "exam_period" | "deadline" | "term_boundary";

export interface AcademicEvent {
  id: string;
  semesterId: string;
  title: string;
  kind: AcademicEventKind;
  startDate: ISODate;
  endDate: ISODate;
  /** `uoft` rows come from the seed file; `custom` rows are user-added. */
  source: "uoft" | "custom";
  /** True when classes do not run -- drives calendar/timeline shading. */
  cancelsClasses: boolean;
  note?: string;
}

export type TaskStatus = "backlog" | "todo" | "in_progress" | "blocked" | "done";

export type Priority = "low" | "medium" | "high";

export interface Task {
  id: string;
  semesterId: string;
  courseId?: string;
  title: string;
  notes?: string;
  status: TaskStatus;
  priority: Priority;
  /** Start of the working window. Drives the timeline bar's left edge. */
  startAt?: ISOInstant;
  /** Due date. Drives the timeline bar's right edge and calendar placement. */
  dueAt?: ISOInstant;
  estimatedMinutes?: number;
  actualMinutes: number;
  labelIds: string[];
  /** Sparse float so reordering never rewrites siblings. */
  position: number;
  completedAt?: ISOInstant;
}

export interface Label {
  id: string;
  semesterId: string;
  name: string;
  accent: AccentKey;
}

export type AssessmentKind =
  "assignment" | "midterm" | "final" | "quiz" | "lab" | "project" | "participation";

export interface Assessment {
  id: string;
  courseId: string;
  title: string;
  kind: AssessmentKind;
  /** Percentage of the final grade, 0-100. */
  weight: number;
  gradeEarned?: number;
  gradeMax?: number;
  dueAt?: ISOInstant;
}

export interface CourseWeek {
  id: string;
  courseId: string;
  weekNumber: number;
  startDate: ISODate;
  topic?: string;
}

export type ResourceKind = "slides" | "tutorial" | "reading" | "recording" | "link";

export interface Resource {
  id: string;
  courseId: string;
  /**
   * The Monday of the teaching week this belongs to, as `YYYY-MM-DD`.
   * A date rather than a synthetic id, so a resource stays attached to the
   * right week even if the term dates are edited afterwards.
   */
  weekId?: ISODate;
  kind: ResourceKind;
  title: string;
  url?: string;
  /** Set when the material is an uploaded file rather than a link. */
  fileId?: string;
  isDone: boolean;
}

/**
 * An uploaded file. The blob lives in IndexedDB, so materials are available
 * offline and never leave the machine. The Supabase adapter will put these in
 * Storage and keep the same row shape.
 */
export interface StoredFile {
  id: string;
  name: string;
  type: string;
  size: number;
  blob: Blob;
}

export interface FocusSession {
  id: string;
  taskId?: string;
  startedAt: ISOInstant;
  endedAt: ISOInstant;
  durationSeconds: number;
}
