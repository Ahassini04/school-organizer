"use client";

import { supabase } from "./supabase-client";
import { makeCloudAdapter, type RecordRow, type RecordsGateway } from "./cloud-adapter";
import type { DataAdapter } from "./adapter";

const TABLE = "records";
const COLUMNS = "store,id,data";

function fail(context: string, error: { message: string } | null): void {
  if (error) throw new Error(`${context}: ${error.message}`);
}

/**
 * The signed-in user's id, cached.
 *
 * The column defaults to `auth.uid()`, so writes would land correctly without
 * this — but naming it explicitly means the upsert's conflict target
 * (user_id, store, id) is fully present in the payload, which is the
 * difference between a well-defined upsert and one that depends on how
 * PostgREST resolves a default it cannot see.
 */
let cachedUserId: string | null = null;

export async function currentUserId(): Promise<string> {
  if (cachedUserId) return cachedUserId;
  const { data, error } = await supabase().auth.getSession();
  fail("reading session", error);
  const id = data.session?.user?.id;
  if (!id) throw new Error("Not signed in.");
  cachedUserId = id;
  return id;
}

/** Called on sign-out, so the next user does not inherit the previous id. */
export function forgetUser(): void {
  cachedUserId = null;
}

const gateway: RecordsGateway = {
  async selectStore(store) {
    const { data, error } = await supabase()
      .from(TABLE)
      .select(COLUMNS)
      .eq("store", store);
    fail(`loading ${store}`, error);
    return (data ?? []) as unknown as RecordRow[];
  },

  async selectOne(store, id) {
    const { data, error } = await supabase()
      .from(TABLE)
      .select(COLUMNS)
      .eq("store", store)
      .eq("id", id)
      .maybeSingle();
    fail(`loading ${store}/${id}`, error);
    return (data ?? undefined) as unknown as RecordRow | undefined;
  },

  async upsert(rows) {
    if (rows.length === 0) return;
    const user_id = await currentUserId();
    const { error } = await supabase()
      .from(TABLE)
      .upsert(
        rows.map((r) => ({ user_id, store: r.store, id: r.id, data: r.data })),
        { onConflict: "user_id,store,id" },
      );
    fail("saving", error);
  },

  async deleteOne(store, id) {
    const { error } = await supabase()
      .from(TABLE)
      .delete()
      .eq("store", store)
      .eq("id", id);
    fail(`deleting ${store}/${id}`, error);
  },

  async deleteMany(store, ids) {
    if (ids.length === 0) return;
    const { error } = await supabase()
      .from(TABLE)
      .delete()
      .eq("store", store)
      .in("id", ids);
    fail(`deleting ${ids.length} from ${store}`, error);
  },

  async clearStores(stores) {
    if (stores.length === 0) return;
    // RLS already scopes this to the signed-in user; there is no filter here
    // that could widen it.
    const { error } = await supabase().from(TABLE).delete().in("store", stores);
    fail("clearing", error);
  },
};

export const supabaseAdapter: DataAdapter = makeCloudAdapter(gateway);
