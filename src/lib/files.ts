"use client";

import { getAdapter } from "@/lib/data";
import { newId } from "@/lib/id";
import type { StoredFile } from "@/lib/types";

/** Roughly what IndexedDB and a phone browser will take without complaint. */
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export async function storeFile(file: File): Promise<StoredFile> {
  const row: StoredFile = {
    id: newId("file"),
    name: file.name,
    type: file.type || "application/octet-stream",
    size: file.size,
    // Read into a Blob so the row does not hold a reference to a File the
    // browser may later invalidate (the user moving or deleting the original).
    blob: new Blob([await file.arrayBuffer()], {
      type: file.type || "application/octet-stream",
    }),
  };
  await getAdapter().put("files", row);
  return row;
}

/**
 * Open a stored file in a new tab. The object URL is revoked on a timer
 * rather than immediately — revoking it synchronously races the tab that is
 * still loading from it.
 */
export async function openFile(fileId: string): Promise<boolean> {
  const row = await getAdapter().get("files", fileId);
  if (!row) return false;
  const url = URL.createObjectURL(row.blob);
  window.open(url, "_blank", "noopener");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
