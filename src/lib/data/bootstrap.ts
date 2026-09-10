"use client";

import { getAdapter, STORES, type StoreName } from "./index";
import { FALL_2026_EVENTS, FALL_2026_SEMESTER } from "@/lib/seed/uoft-fall-2026";
import {
  SEED_ASSESSMENTS,
  SEED_COURSES,
  SEED_FOCUS,
  SEED_LABELS,
  SEED_MEETINGS,
  SEED_RESOURCES,
  SEED_TASKS,
} from "@/lib/seed/seed";

/**
 * Bump when the sample data changes shape enough to be worth re-laying.
 * Only ever replaces data that is still untouched sample data — see below.
 */
// 3 filed the sample materials against teaching weeks for the course matrix.
// 4 dropped the Backlog column.
const SEED_VERSION = 4;
const VERSION_KEY = "deep-field:seed-version";
const TOUCHED_KEY = "deep-field:user-touched";

/** Called once a real edit happens, so we never overwrite the user's work. */
export function markUserTouched() {
  try {
    localStorage.setItem(TOUCHED_KEY, "1");
  } catch {
    /* private mode — treat as touched-unknown and stay conservative */
  }
}

function hasUserTouched(): boolean {
  try {
    return localStorage.getItem(TOUCHED_KEY) === "1";
  } catch {
    return true;
  }
}

function storedVersion(): number {
  try {
    return Number(localStorage.getItem(VERSION_KEY) ?? 0);
  } catch {
    return SEED_VERSION;
  }
}

async function writeSeed(): Promise<void> {
  const db = getAdapter();
  await db.put("semesters", FALL_2026_SEMESTER);
  await db.putMany("academicEvents", FALL_2026_EVENTS);
  await db.putMany("courses", SEED_COURSES);
  await db.putMany("courseMeetings", SEED_MEETINGS);
  await db.putMany("labels", SEED_LABELS);
  await db.putMany("assessments", SEED_ASSESSMENTS);
  await db.putMany("tasks", SEED_TASKS);
  await db.putMany("resources", SEED_RESOURCES);
  await db.putMany("focusSessions", SEED_FOCUS);
  try {
    localStorage.setItem(VERSION_KEY, String(SEED_VERSION));
  } catch {
    /* nothing to do */
  }
}

async function clearAll(): Promise<void> {
  await getAdapter().restore(Object.fromEntries(STORES.map((k) => [k, []])));
}

/**
 * Sample *content*, as opposed to term scaffolding.
 *
 * The semester and the academic events are real — they are UofT's published
 * dates, not placeholders — and the labels are generic workflow tags worth
 * keeping. Everything here is invented teaching material that exists only to
 * give the empty app something to show.
 */
const CONTENT_STORES: StoreName[] = [
  "courses",
  "courseMeetings",
  "courseWeeks",
  "resources",
  "tasks",
  "assessments",
  "focusSessions",
];

/**
 * Clear the sample courses and everything hanging off them, ready for real
 * ones. Keeps the term dates, the closures and the labels.
 *
 * Note what this deliberately does *not* do: delete the semester row. A plain
 * "delete everything" leaves `bootstrap()` unable to find a semester on the
 * next load, at which point it helpfully lays the whole sample set down
 * again — so wiping the database is not a way to end up with an empty app.
 * Marking the data as touched is the other half: without it a later seed-
 * version bump would treat this as untouched sample data and refill it.
 */
export async function startFresh(): Promise<void> {
  await getAdapter().restore(Object.fromEntries(CONTENT_STORES.map((k) => [k, []])));
  markUserTouched();
}

/** Wipe and re-lay the sample data. Exposed in Settings. */
export async function reseed(): Promise<void> {
  await clearAll();
  await writeSeed();
  try {
    localStorage.removeItem(TOUCHED_KEY);
  } catch {
    /* nothing to do */
  }
}

/**
 * First run: lay down the term dates and sample courses.
 *
 * If the sample data has been upgraded and the user has not edited anything
 * yet, refresh it — otherwise leave their data strictly alone. Losing real
 * work to a seed bump would be far worse than showing slightly stale samples.
 */
export async function bootstrap(): Promise<void> {
  const db = getAdapter();
  const existing = await db.get("semesters", FALL_2026_SEMESTER.id);

  if (!existing) {
    await writeSeed();
    return;
  }

  if (storedVersion() < SEED_VERSION && !hasUserTouched()) {
    await reseed();
    return;
  }

  await migrateBacklog();
}

/**
 * The Backlog column is gone; anything parked there is To do now.
 *
 * This runs even when the user has touched their data, because unlike a seed
 * refresh it cannot lose anything — and a task left on a status with no
 * column would simply stop appearing on the board. Idempotent: once there is
 * nothing left to move it does one read and returns.
 */
async function migrateBacklog(): Promise<void> {
  const db = getAdapter();
  const tasks = await db.list("tasks");
  const stale = tasks.filter((t) => (t.status as string) === "backlog");
  if (stale.length === 0) return;
  await db.putMany(
    "tasks",
    stale.map((t) => ({ ...t, status: "todo" as const })),
  );
}
