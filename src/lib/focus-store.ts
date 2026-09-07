"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Pomodoro state, kept outside React so the countdown survives navigation
 * and a page reload. Elapsed time is derived from a wall-clock timestamp
 * rather than counted by an interval — a backgrounded tab throttles timers,
 * and a session that silently under-counts would make the logged hours a lie.
 */
export type FocusMode = "work" | "break";

export const FOCUS_LENGTHS: Record<FocusMode, number> = {
  work: 25 * 60,
  break: 5 * 60,
};

interface FocusState {
  taskId?: string;
  mode: FocusMode;
  /** Epoch ms when the current run began; undefined while paused. */
  runningSince?: number;
  /** Seconds banked from previous runs in this session. */
  banked: number;
  open: boolean;

  start: (taskId?: string) => void;
  pause: () => void;
  resume: () => void;
  setMode: (mode: FocusMode) => void;
  attach: (taskId?: string) => void;
  setOpen: (open: boolean) => void;
  /** Clears the session and returns the seconds it accumulated. */
  finish: () => number;
}

export const useFocus = create<FocusState>()(
  persist(
    (set, get) => ({
      mode: "work",
      banked: 0,
      open: false,

      start: (taskId) =>
        set({ taskId, banked: 0, runningSince: Date.now(), open: true, mode: "work" }),

      pause: () => {
        const { runningSince, banked } = get();
        if (!runningSince) return;
        set({
          banked: banked + Math.floor((Date.now() - runningSince) / 1000),
          runningSince: undefined,
        });
      },

      resume: () => {
        if (get().runningSince) return;
        set({ runningSince: Date.now() });
      },

      setMode: (mode) => set({ mode, banked: 0, runningSince: Date.now() }),
      attach: (taskId) => set({ taskId }),
      setOpen: (open) => set({ open }),

      finish: () => {
        const total = elapsedSeconds(get());
        set({ banked: 0, runningSince: undefined, taskId: undefined, open: false });
        return total;
      },
    }),
    {
      name: "deep-field:focus",
      partialize: (s) => ({
        taskId: s.taskId,
        mode: s.mode,
        runningSince: s.runningSince,
        banked: s.banked,
        open: s.open,
      }),
    },
  ),
);

export function elapsedSeconds(s: Pick<FocusState, "runningSince" | "banked">): number {
  const live = s.runningSince ? Math.floor((Date.now() - s.runningSince) / 1000) : 0;
  return s.banked + live;
}

export function clock(seconds: number): string {
  const m = Math.floor(Math.abs(seconds) / 60);
  const sec = Math.abs(seconds) % 60;
  return `${seconds < 0 ? "+" : ""}${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}
