import { beforeEach, describe, expect, it } from "vitest";
import { makeCloudAdapter, type RecordRow, type RecordsGateway } from "./cloud-adapter";
import type { DataAdapter, Db, StoreName } from "./adapter";
import { STORES } from "./adapter";

/**
 * None of this can be run against a real project from CI, so the logic lives
 * behind a gateway and the gateway gets faked here. What is under test is the
 * routing (which store goes to the cloud and which stays local), the replace
 * semantics of restore, and the batching — not supabase-js.
 */
function fakeGateway() {
  const rows = new Map<string, RecordRow>();
  const key = (store: string, id: string) => `${store}/${id}`;
  const upsertCalls: number[] = [];

  const gateway: RecordsGateway = {
    async selectStore(store) {
      return [...rows.values()].filter((r) => r.store === store);
    },
    async selectOne(store, id) {
      return rows.get(key(store, id));
    },
    async upsert(incoming) {
      upsertCalls.push(incoming.length);
      for (const r of incoming) rows.set(key(r.store, r.id), r);
    },
    async deleteOne(store, id) {
      rows.delete(key(store, id));
    },
    async clearStores(stores) {
      for (const [k, r] of rows) if (stores.includes(r.store)) rows.delete(k);
    },
  };
  return { gateway, rows, upsertCalls };
}

function fakeLocal() {
  const stores = new Map<StoreName, Map<string, unknown>>();
  for (const s of STORES) stores.set(s, new Map());
  const local: DataAdapter = {
    async list(store) {
      return [...stores.get(store)!.values()] as never;
    },
    async get(store, id) {
      return stores.get(store)!.get(id) as never;
    },
    async put(store, value) {
      stores.get(store)!.set((value as { id: string }).id, value);
      return value;
    },
    async putMany(store, values) {
      for (const v of values) stores.get(store)!.set((v as { id: string }).id, v);
      return values;
    },
    async remove(store, id) {
      stores.get(store)!.delete(id);
    },
    async dump() {
      const out = {} as Record<StoreName, unknown[]>;
      for (const s of STORES) out[s] = [...stores.get(s)!.values()];
      return out;
    },
    async restore(data) {
      for (const s of STORES) {
        if (!data[s]) continue;
        const m = stores.get(s)!;
        m.clear();
        for (const r of data[s]!) m.set((r as { id: string }).id, r);
      }
    },
  };
  return { local, stores };
}

const task = (id: string) => ({ id, title: id }) as unknown as Db["tasks"];
const file = (id: string) => ({ id, name: id }) as unknown as Db["files"];

describe("cloud adapter", () => {
  let fixture: ReturnType<typeof fakeGateway>;
  let localFixture: ReturnType<typeof fakeLocal>;
  let adapter: DataAdapter;

  beforeEach(() => {
    fixture = fakeGateway();
    localFixture = fakeLocal();
    adapter = makeCloudAdapter(fixture.gateway, localFixture.local);
  });

  it("round-trips a record through the cloud", async () => {
    await adapter.put("tasks", task("t1"));
    expect(await adapter.get("tasks", "t1")).toEqual(task("t1"));
    expect(await adapter.list("tasks")).toEqual([task("t1")]);
  });

  it("keeps collections apart", async () => {
    await adapter.put("tasks", task("shared-id"));
    await adapter.put("labels", { id: "shared-id" } as unknown as Db["labels"]);
    expect(await adapter.list("tasks")).toHaveLength(1);
    expect(await adapter.list("labels")).toHaveLength(1);
  });

  it("returns undefined for a record that is not there", async () => {
    expect(await adapter.get("tasks", "nope")).toBeUndefined();
  });

  it("removes a record", async () => {
    await adapter.put("tasks", task("t1"));
    await adapter.remove("tasks", "t1");
    expect(await adapter.list("tasks")).toEqual([]);
  });

  // Files carry a Blob, which cannot be JSON and so cannot be a JSONB row.
  it("keeps uploaded files on the device, never in the cloud", async () => {
    await adapter.put("files", file("f1"));
    expect(fixture.rows.size).toBe(0);
    expect(await localFixture.local.list("files")).toEqual([file("f1")]);
    expect(await adapter.get("files", "f1")).toEqual(file("f1"));
  });

  it("batches large writes rather than sending one huge payload", async () => {
    const many = Array.from({ length: 1200 }, (_, i) => task(`t${i}`));
    await adapter.putMany("tasks", many);
    expect(fixture.upsertCalls).toEqual([500, 500, 200]);
    expect(await adapter.list("tasks")).toHaveLength(1200);
  });

  it("sends nothing at all for an empty putMany", async () => {
    await adapter.putMany("tasks", []);
    expect(fixture.upsertCalls).toEqual([]);
  });

  it("dumps the cloud and the local files together", async () => {
    await adapter.put("tasks", task("t1"));
    await adapter.put("files", file("f1"));
    const snapshot = await adapter.dump();
    expect(snapshot.tasks).toEqual([task("t1")]);
    expect(snapshot.files).toEqual([file("f1")]);
  });

  describe("restore", () => {
    it("replaces rather than merges, so an import can delete", async () => {
      await adapter.putMany("tasks", [task("old-1"), task("old-2")]);
      await adapter.restore({ tasks: [task("new-1")] });
      expect(await adapter.list("tasks")).toEqual([task("new-1")]);
    });

    it("leaves collections the backup never mentioned alone", async () => {
      await adapter.put("labels", { id: "keep" } as unknown as Db["labels"]);
      await adapter.restore({ tasks: [task("t1")] });
      expect(await adapter.list("labels")).toHaveLength(1);
    });

    it("routes files in a backup to the device, not the cloud", async () => {
      await adapter.restore({ files: [file("f1")], tasks: [task("t1")] });
      expect(await localFixture.local.list("files")).toEqual([file("f1")]);
      expect([...fixture.rows.values()].some((r) => r.store === "files")).toBe(false);
    });

    it("batches a large restore too", async () => {
      const many = Array.from({ length: 700 }, (_, i) => task(`t${i}`));
      await adapter.restore({ tasks: many });
      expect(fixture.upsertCalls).toEqual([500, 200]);
    });
  });
});
