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
