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
export type AccentKey =
  | "cobalt"
  | "ember"
  | "citrus"
  | "teal"
  | "cyan"
  | "coral"
  /** Legacy keys from when the palette was three hues with two aliases. */
  | "magenta"
  | "moss"
  | "slate";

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

export type TaskStatus = "todo" | "in_progress" | "blocked" | "done";

export type Priority = "low" | "medium" | "high";

export interface Task {
  id: string;
  semesterId: string;
  courseId?: string;
  title: string;
  notes?: string;
  status: TaskStatus;
  priority: Priority;
  /**
   * Start of the working window. With `dueAt` more than a day later this is
   * drawn as a bar across those days on the calendar and stated in words on
   * the board -- see src/lib/calendar/spans.ts.
   */
  startAt?: ISOInstant;
  /** Due date: the calendar placement, and the closing edge of the window. */
  dueAt?: ISOInstant;
  actualMinutes: number;
  labelIds: string[];
  /** Sparse float so reordering never rewrites siblings. */
  position: number;
  completedAt?: ISOInstant;
  /**
   * Shared by every copy a repeat created, so a series can be deleted whole.
   * Each copy is otherwise an ordinary, independent task -- see
   * src/lib/calendar/repeat.ts for why these are rows and not a rule.
   */
  seriesId?: string;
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
  /** Shared by every copy a repeat created. See Task.seriesId. */
  seriesId?: string;
}

export interface FocusSession {
  id: string;
  taskId?: string;
  startedAt: ISOInstant;
  endedAt: ISOInstant;
  durationSeconds: number;
}
