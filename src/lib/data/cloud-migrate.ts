"use client";

import { localAdapter } from "./local-adapter";
import { supabaseAdapter } from "./supabase-adapter";

export type UploadOutcome = "uploaded" | "cloud-has-data" | "nothing-to-upload";

/**
 * The first sign-in on a browser that already has real work in it.
 *
 * Without this, signing in would swap the adapter to an empty cloud and the
 * bootstrap would helpfully lay down sample data on top — so a term's worth of
 * tasks would appear to have vanished, while still sitting in IndexedDB where
 * nothing would ever read them again.
 *
 * Only ever runs when the cloud is genuinely empty, so it cannot overwrite
 * data already synced from another device. It is one-way and one-time by
 * construction rather than by a flag.
 */
export async function uploadLocalIfCloudEmpty(): Promise<UploadOutcome> {
  const cloudSemesters = await supabaseAdapter.list("semesters");
  if (cloudSemesters.length > 0) return "cloud-has-data";

  const localSemesters = await localAdapter.list("semesters");
  if (localSemesters.length === 0) return "nothing-to-upload";

  await supabaseAdapter.restore(await localAdapter.dump());
  return "uploaded";
}
