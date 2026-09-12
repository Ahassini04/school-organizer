import { STORES, type DataAdapter, type Db, type StoreName } from "./adapter";

/**
 * The cloud adapter, expressed against a tiny gateway rather than against
 * supabase-js directly.
 *
 * The point is testability: none of this can be exercised against a real
 * project from CI, so the part that carries the logic — which store goes
 * where, how a restore replaces rather than merges, chunking — is written
 * against an interface a fake can satisfy. `supabase-adapter.ts` is then a
 * thin, boring implementation of that interface with nothing to get wrong.
 */
export interface RecordRow {
  store: string;
  id: string;
  data: unknown;
}

export interface RecordsGateway {
  selectStore(store: string): Promise<RecordRow[]>;
  selectOne(store: string, id: string): Promise<RecordRow | undefined>;
  upsert(rows: RecordRow[]): Promise<void>;
  deleteOne(store: string, id: string): Promise<void>;
  deleteMany(store: string, ids: string[]): Promise<void>;
  /** Remove every row in these stores for the current user. */
  clearStores(stores: string[]): Promise<void>;
}

/** Supabase rejects very large payloads; batch writes rather than discovering that. */
const CHUNK = 500;

function chunk<T>(rows: T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

export function makeCloudAdapter(gateway: RecordsGateway): DataAdapter {
  return {
    async list(store) {
      const rows = await gateway.selectStore(store);
      return rows.map((r) => r.data) as never;
    },

    async get(store, id) {
      const row = await gateway.selectOne(store, id);
      return (row?.data ?? undefined) as never;
    },

    async put(store, value) {
      const id = (value as { id: string }).id;
      await gateway.upsert([{ store, id, data: value }]);
      return value;
    },

    async putMany(store, values) {
      if (values.length === 0) return values;
      for (const batch of chunk(values)) {
        await gateway.upsert(
          batch.map((v) => ({ store, id: (v as { id: string }).id, data: v })),
        );
      }
      return values;
    },

    async remove(store, id) {
      await gateway.deleteOne(store, id);
    },

    async removeMany(store, ids) {
      if (ids.length === 0) return;
      for (const batch of chunk(ids)) await gateway.deleteMany(store, batch);
    },

    async dump() {
      const out = {} as Record<StoreName, unknown[]>;
      for (const store of STORES) {
        out[store] = (await gateway.selectStore(store)).map((r) => r.data);
      }
      return out;
    },

    /**
     * Replace, not merge — the same contract the local adapter has, because
     * importing a backup has to be able to *remove* things. Only the stores
     * present in the payload are touched, so a partial export cannot wipe
     * collections it never mentioned.
     */
    async restore(data) {
      const present = STORES.filter((s) => data[s]);
      if (present.length > 0) await gateway.clearStores(present);
      for (const store of present) {
        const rows = data[store] ?? [];
        for (const batch of chunk(rows)) {
          await gateway.upsert(
            batch.map((r) => ({ store, id: (r as { id: string }).id, data: r })),
          );
        }
      }
    },
  } satisfies DataAdapter as DataAdapter;
}

export type { Db };
