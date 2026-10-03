"use client";

import { getAdapter, isCloudBacked, localAdapter, STORES, type StoreName } from "./index";
import { FALL_2026_EVENTS, FALL_2026_SEMESTER } from "@/lib/seed/uoft-fall-2026";
import {
  SEED_ASSESSMENTS,
  SEED_COURSES,
  SEED_FOCUS,
  SEED_LABELS,
  SEED_MEETINGS,
  SEED_TASKS,
} from "@/lib/seed/seed";

/**
 * Bump when the sample data changes shape enough to be worth re-laying.
 * Only ever replaces data that is still untouched sample data — see below.
 */
// 3 filed the sample materials against teaching weeks for the course matrix.
// 4 dropped the Backlog column.
// 5 stopped laying down sample *content* on a first run — see writeScaffolding.
const SEED_VERSION = 5;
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

/**
 * The scaffolding a new account needs, and nothing more.
 *
 * The split matters now that the app has other people using it. The semester
 * and the closures are *real* — UofT's published sessional dates — and the
 * labels are generic workflow tags, so laying those down saves everyone the
 * same tedious typing. The courses and their tasks are invented, and arriving
 * to a term full of somebody else's compilers assignments is confusing rather
 * than helpful. So a first run gets this, and sample content is opt-in from
 * Settings.
 */
async function writeScaffolding(): Promise<void> {
  const db = getAdapter();
  await db.put("semesters", FALL_2026_SEMESTER);
  await db.putMany("academicEvents", FALL_2026_EVENTS);
  await db.putMany("labels", SEED_LABELS);
  try {
    localStorage.setItem(VERSION_KEY, String(SEED_VERSION));
  } catch {
    /* nothing to do */
  }
}

/** The demo term: three courses and everything hanging off them. */
async function writeSampleContent(): Promise<void> {
  const db = getAdapter();
  await db.putMany("courses", SEED_COURSES);
  await db.putMany("courseMeetings", SEED_MEETINGS);
  await db.putMany("assessments", SEED_ASSESSMENTS);
  await db.putMany("tasks", SEED_TASKS);
  await db.putMany("focusSessions", SEED_FOCUS);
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

/** Wipe, then lay down the scaffolding *and* the demo term. Opt-in, in Settings. */
export async function reseed(): Promise<void> {
  await clearAll();
  await writeScaffolding();
  await writeSampleContent();
  try {
    localStorage.removeItem(TOUCHED_KEY);
  } catch {
    /* nothing to do */
  }
}

/**
 * First run: lay down the term scaffolding and stop there.
 *
 * A new account arrives to an empty term with the right dates in it, not to
 * somebody else's courses. Sample content is a button in Settings.
 *
 * If the scaffolding has been revised and the user has not edited anything
 * yet, refresh it — otherwise leave their data strictly alone. Losing real
 * work to a version bump would be far worse than slightly stale dates.
 */
export async function bootstrap(): Promise<void> {
  const db = getAdapter();
  const existing = await db.get("semesters", FALL_2026_SEMESTER.id);

  if (!existing) {
    await writeScaffolding();
    return;
  }

  // Never against the cloud. Both flags live in this browser's localStorage,
  // so on a device that has just signed in they read "version 0, untouched"
  // whatever the account holds — and this branch wiped a real term that way,
  // the first time the same account was opened on a phone.
  if (!isCloudBacked() && storedVersion() < SEED_VERSION && !hasUserTouched()) {
    await clearAll();
    await writeScaffolding();
    return;
  }

  await migrateBacklog();
}

/**
 * Wipe this browser's local copy.
 *
 * Called when a *different* account signs in here. Nothing reads this copy
 * once you are signed in — every collection comes from the cloud — so this is
 * not closing a leak; it is not leaving one person's term sitting on a shared
 * machine after they have gone. It is also the only thing that ever reclaims
 * that space, since a signed-in browser never writes to IndexedDB again.
 */
export async function clearLocalData(): Promise<void> {
  await localAdapter.restore(Object.fromEntries(STORES.map((k) => [k, []])));
  for (const key of [VERSION_KEY, TOUCHED_KEY]) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* nothing to do */
    }
  }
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
