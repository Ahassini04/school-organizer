"use client";

import type { DataAdapter } from "./adapter";
import { localAdapter } from "./local-adapter";

/**
 * Adapter selection. Supabase takes over the moment its env vars exist;
 * until then everything runs against IndexedDB with no setup at all.
 */
export function getAdapter(): DataAdapter {
  return localAdapter;
}

export const isCloudBacked = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);

export * from "./adapter";
