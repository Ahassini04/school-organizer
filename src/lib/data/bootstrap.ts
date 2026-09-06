"use client";

import { getAdapter } from "./index";
import { FALL_2026_EVENTS, FALL_2026_SEMESTER } from "@/lib/seed/uoft-fall-2026";
import {
  SEED_ASSESSMENTS,
  SEED_COURSES,
  SEED_LABELS,
  SEED_MEETINGS,
  SEED_RESOURCES,
  SEED_TASKS,
} from "@/lib/seed/seed";

/**
 * First run only: lay down the Fall 2026 term dates and placeholder courses.
 * Guarded on the semester row, so re-running never clobbers real work.
 */
export async function bootstrap(): Promise<void> {
  const db = getAdapter();
  const existing = await db.get("semesters", FALL_2026_SEMESTER.id);
  if (existing) return;

  await db.put("semesters", FALL_2026_SEMESTER);
  await db.putMany("academicEvents", FALL_2026_EVENTS);
  await db.putMany("courses", SEED_COURSES);
  await db.putMany("courseMeetings", SEED_MEETINGS);
  await db.putMany("labels", SEED_LABELS);
  await db.putMany("assessments", SEED_ASSESSMENTS);
  await db.putMany("tasks", SEED_TASKS);
  await db.putMany("resources", SEED_RESOURCES);
}
