"use client";

import { openDB, type IDBPDatabase } from "idb";
import { STORES, type DataAdapter, type Db, type StoreName } from "./adapter";

const DB_NAME = "deep-field";
// 2 added the `files` store for uploaded course materials.
// 3 removed it again: materials are links now, and leaving the store behind
//   would strand tens of megabytes of blobs nothing can ever read.
const DB_VERSION = 3;

let dbPromise: Promise<IDBPDatabase> | null = null;

function db() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(database) {
        for (const store of STORES) {
          if (!database.objectStoreNames.contains(store)) {
            database.createObjectStore(store, { keyPath: "id" });
          }
        }
        // Anything the app no longer knows about. An object store can only be
        // dropped inside an upgrade, so this is the one place it can happen.
        for (const name of Array.from(database.objectStoreNames)) {
          if (!(STORES as string[]).includes(name)) database.deleteObjectStore(name);
        }
      },
    });
  }
  return dbPromise;
}

/**
 * Zero-setup persistence: everything lives in this browser. Swapping in the
 * Supabase adapter later is a one-line change in `src/lib/data/index.ts`,
 * because both satisfy DataAdapter.
 */
export const localAdapter: DataAdapter = {
  async list(store) {
    return (await (await db()).getAll(store)) as never;
  },
  async get(store, id) {
    return (await (await db()).get(store, id)) as never;
  },
  async put(store, value) {
    await (await db()).put(store, value);
    return value;
  },
  async putMany(store, values) {
    const database = await db();
    const tx = database.transaction(store, "readwrite");
    await Promise.all(values.map((v) => tx.store.put(v)));
    await tx.done;
    return values;
  },
  async remove(store, id) {
    await (await db()).delete(store, id);
  },
  async removeMany(store, ids) {
    if (ids.length === 0) return;
    const database = await db();
    const tx = database.transaction(store, "readwrite");
    await Promise.all(ids.map((id) => tx.store.delete(id)));
    await tx.done;
  },
  async dump() {
    const database = await db();
    const out = {} as Record<StoreName, unknown[]>;
    for (const store of STORES) out[store] = await database.getAll(store);
    return out;
  },
  async restore(data) {
    const database = await db();
    for (const store of STORES) {
      const rows = data[store];
      if (!rows) continue;
      const tx = database.transaction(store, "readwrite");
      await tx.store.clear();
      await Promise.all(rows.map((r) => tx.store.put(r as Db[StoreName])));
      await tx.done;
    }
  },
};
