import { beforeEach, describe, expect, it } from "vitest";
import { makeCloudAdapter, type RecordRow, type RecordsGateway } from "./cloud-adapter";
import type { DataAdapter, Db } from "./adapter";

/**
 * None of this can be run against a real project from CI, so the logic lives
 * behind a gateway and the gateway gets faked here. What is under test is the
 * mapping onto rows, the replace semantics of restore, and the write
 * batching — not supabase-js.
 */
function fakeGateway() {
  const rows = new Map<string, RecordRow>();
  const key = (store: string, id: string) => `${store}/${id}`;
  const upsertCalls: number[] = [];
  const deleteCalls: number[] = [];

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
    async deleteMany(store, ids) {
      deleteCalls.push(ids.length);
      for (const id of ids) rows.delete(key(store, id));
    },
    async clearStores(stores) {
      for (const [k, r] of rows) if (stores.includes(r.store)) rows.delete(k);
    },
  };
  return { gateway, rows, upsertCalls, deleteCalls };
}

const task = (id: string) => ({ id, title: id }) as unknown as Db["tasks"];

describe("cloud adapter", () => {
  let fixture: ReturnType<typeof fakeGateway>;
  let adapter: DataAdapter;

  beforeEach(() => {
    fixture = fakeGateway();
    adapter = makeCloudAdapter(fixture.gateway);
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

  it("removes a whole series in one request", async () => {
    await adapter.putMany("tasks", [task("t1"), task("t2"), task("t3")]);
    await adapter.removeMany("tasks", ["t1", "t3"]);
    expect(fixture.deleteCalls).toEqual([2]);
    expect(await adapter.list("tasks")).toEqual([task("t2")]);
  });

  it("batches a large removeMany the same way it batches writes", async () => {
    const many = Array.from({ length: 1200 }, (_, i) => task(`t${i}`));
    await adapter.putMany("tasks", many);
    await adapter.removeMany(
      "tasks",
      many.map((t) => t.id),
    );
    expect(fixture.deleteCalls).toEqual([500, 500, 200]);
    expect(await adapter.list("tasks")).toEqual([]);
  });

  it("sends nothing at all for an empty removeMany", async () => {
    await adapter.removeMany("tasks", []);
    expect(fixture.deleteCalls).toEqual([]);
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

    it("batches a large restore too", async () => {
      const many = Array.from({ length: 700 }, (_, i) => task(`t${i}`));
      await adapter.restore({ tasks: many });
      expect(fixture.upsertCalls).toEqual([500, 200]);
    });
  });
});
