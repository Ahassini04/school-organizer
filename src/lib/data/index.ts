"use client";

import type { DataAdapter } from "./adapter";
import { localAdapter } from "./local-adapter";
import { supabaseAdapter } from "./supabase-adapter";
import { cloudConfigured } from "./supabase-client";

/**
 * Adapter selection.
 *
 * Two conditions, and both matter. `cloudConfigured` says this build was given
 * a project; `signedIn` says there is a session to write under. Row-level
 * security means an unauthenticated cloud write does not fail loudly — it
 * matches no rows and quietly does nothing — so the app stays on IndexedDB
 * until a real session exists rather than appearing to save into a void.
 */
let signedIn = false;

export function setSignedIn(value: boolean): void {
  signedIn = value;
}

export function isSignedIn(): boolean {
  return signedIn;
}

export function getAdapter(): DataAdapter {
  return cloudConfigured && signedIn ? supabaseAdapter : localAdapter;
}

/** True only when data is actually going to the cloud right now. */
export function isCloudBacked(): boolean {
  return cloudConfigured && signedIn;
}

export { cloudConfigured };
export { localAdapter };
export * from "./adapter";
