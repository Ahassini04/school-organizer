import type {
  AcademicEvent,
  Assessment,
  Course,
  CourseMeeting,
  FocusSession,
  Label,
  Semester,
  Task,
} from "@/lib/types";

/**
 * Every collection the app persists. Both the local IndexedDB adapter and
 * (later) the Supabase adapter implement exactly this shape, so the views
 * never learn which one is in use.
 */
export interface Db {
  semesters: Semester;
  courses: Course;
  courseMeetings: CourseMeeting;
  academicEvents: AcademicEvent;
  tasks: Task;
  labels: Label;
  assessments: Assessment;
  focusSessions: FocusSession;
}

export type StoreName = keyof Db;

export interface DataAdapter {
  list<K extends StoreName>(store: K): Promise<Db[K][]>;
  get<K extends StoreName>(store: K, id: string): Promise<Db[K] | undefined>;
  put<K extends StoreName>(store: K, value: Db[K]): Promise<Db[K]>;
  putMany<K extends StoreName>(store: K, values: Db[K][]): Promise<Db[K][]>;
  remove<K extends StoreName>(store: K, id: string): Promise<void>;
  /**
   * Delete a batch in one go. Deleting a repeating series row by row is not
   * the same thing: each row is its own transaction, so a reload landing
   * mid-loop leaves the tail of the series behind.
   */
  removeMany<K extends StoreName>(store: K, ids: string[]): Promise<void>;
  /** Full snapshot, for the JSON export/import backup. */
  dump(): Promise<Record<StoreName, unknown[]>>;
  restore(data: Partial<Record<StoreName, unknown[]>>): Promise<void>;
}

export const STORES: StoreName[] = [
  "semesters",
  "courses",
  "courseMeetings",
  "academicEvents",
  "tasks",
  "labels",
  "assessments",
  "focusSessions",
];
