"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Which semester the whole app is scoped to. Kept outside React and persisted,
 * so switching term survives a reload and every view agrees on the answer.
 *
 * `undefined` means "not chosen yet" — useSemester resolves that to the row
 * flagged active, falling back to the newest. Storing a resolved id here at
 * boot would race the first data load.
 */
interface ActiveSemesterState {
  id?: string;
  setId: (id: string) => void;
}

export const useActiveSemester = create<ActiveSemesterState>()(
  persist(
    (set) => ({
      setId: (id) => set({ id }),
    }),
    { name: "deep-field:semester", partialize: (s) => ({ id: s.id }) },
  ),
);
