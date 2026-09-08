import type {
  AcademicEvent,
  Assessment,
  Course,
  CourseMeeting,
  CourseWeek,
  FocusSession,
  Label,
  Resource,
  Semester,
  StoredFile,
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
  courseWeeks: CourseWeek;
  resources: Resource;
  tasks: Task;
  labels: Label;
  assessments: Assessment;
  focusSessions: FocusSession;
  files: StoredFile;
}

export type StoreName = keyof Db;

export interface DataAdapter {
  list<K extends StoreName>(store: K): Promise<Db[K][]>;
  get<K extends StoreName>(store: K, id: string): Promise<Db[K] | undefined>;
  put<K extends StoreName>(store: K, value: Db[K]): Promise<Db[K]>;
  putMany<K extends StoreName>(store: K, values: Db[K][]): Promise<Db[K][]>;
  remove<K extends StoreName>(store: K, id: string): Promise<void>;
  /** Full snapshot, for the JSON export/import backup. */
  dump(): Promise<Record<StoreName, unknown[]>>;
  restore(data: Partial<Record<StoreName, unknown[]>>): Promise<void>;
}

export const STORES: StoreName[] = [
  "semesters",
  "courses",
  "courseMeetings",
  "academicEvents",
  "courseWeeks",
  "resources",
  "tasks",
  "labels",
  "assessments",
  "focusSessions",
  "files",
];
