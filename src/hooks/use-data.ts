"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getAdapter, type Db, type StoreName } from "@/lib/data";
import { markUserTouched } from "@/lib/data/bootstrap";

export function useCollection<K extends StoreName>(store: K) {
  return useQuery({
    queryKey: [store],
    queryFn: () => getAdapter().list(store),
  });
}

/** Optimistic write: the board and timeline must feel instant while dragging. */
export function usePut<K extends StoreName>(store: K) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (value: Db[K]) => {
      markUserTouched();
      return getAdapter().put(store, value);
    },
    onMutate: async (value) => {
      await qc.cancelQueries({ queryKey: [store] });
      const prev = qc.getQueryData<Db[K][]>([store]) ?? [];
      const next = prev.some(
        (r) => (r as { id: string }).id === (value as { id: string }).id,
      )
        ? prev.map((r) =>
            (r as { id: string }).id === (value as { id: string }).id ? value : r,
          )
        : [...prev, value];
      qc.setQueryData([store], next);
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData([store], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [store] }),
  });
}

export function useRemove<K extends StoreName>(store: K) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => {
      markUserTouched();
      return getAdapter().remove(store, id);
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: [store] });
      const prev = qc.getQueryData<Db[K][]>([store]) ?? [];
      qc.setQueryData(
        [store],
        prev.filter((r) => (r as { id: string }).id !== id),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData([store], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [store] }),
  });
}

/**
 * Write a batch as one mutation.
 *
 * A repeating task is a dozen rows, and a dozen separate `put`s would be a
 * dozen round-trips and a dozen renders. The adapter already batches
 * underneath (the cloud one chunks); this just stops the UI from doing the
 * work twelve times.
 */
export function usePutMany<K extends StoreName>(store: K) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values: Db[K][]) => {
      markUserTouched();
      return getAdapter().putMany(store, values);
    },
    onMutate: async (values) => {
      await qc.cancelQueries({ queryKey: [store] });
      const prev = qc.getQueryData<Db[K][]>([store]) ?? [];
      const incoming = new Set(values.map((v) => (v as { id: string }).id));
      qc.setQueryData(
        [store],
        [...prev.filter((r) => !incoming.has((r as { id: string }).id)), ...values],
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData([store], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [store] }),
  });
}

/**
 * Delete a batch as one mutation — deleting a repeat you regret is the only
 * reason this exists, and doing it row by row leaves the list flickering
 * through every intermediate state.
 *
 * It goes down to `removeMany` rather than looping `remove` for a second
 * reason: a loop is one transaction per row, so closing or reloading the tab
 * while it runs deletes the first task of a series and strands the rest.
 * That is a partial delete the user never asked for and cannot see.
 */
export function useRemoveMany<K extends StoreName>(store: K) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      markUserTouched();
      return getAdapter().removeMany(store, ids);
    },
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: [store] });
      const prev = qc.getQueryData<Db[K][]>([store]) ?? [];
      const gone = new Set(ids);
      qc.setQueryData(
        [store],
        prev.filter((r) => !gone.has((r as { id: string }).id)),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData([store], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [store] }),
  });
}
