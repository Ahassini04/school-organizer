"use client";

import type { DataAdapter } from "./adapter";
import { localAdapter } from "./local-adapter";

/**
 * Adapter selection.
 *
 * There is only one adapter today: everything runs against IndexedDB, in this
 * browser, with no setup at all. The Supabase adapter this interface was
 * designed for has not been written yet — so setting `NEXT_PUBLIC_SUPABASE_*`
 * does nothing, and `isCloudBacked` deliberately reports false rather than
 * letting the UI claim a sync that is not happening. See SETUP.md.
 */
export function getAdapter(): DataAdapter {
  return localAdapter;
}

export const isCloudBacked = false;

export * from "./adapter";
