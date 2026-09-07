import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clock, elapsedSeconds, useFocus } from "./focus-store";

describe("clock", () => {
  it("formats mm:ss and marks overtime with a plus", () => {
    expect(clock(1500)).toBe("25:00");
    expect(clock(65)).toBe("01:05");
    expect(clock(0)).toBe("00:00");
    expect(clock(-90)).toBe("+01:30");
  });
});

describe("focus session accounting", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-13T18:00:00Z"));
    useFocus.setState({ taskId: undefined, banked: 0, runningSince: undefined });
  });
  afterEach(() => vi.useRealTimers());

  it("derives elapsed time from the wall clock, not from ticks", () => {
    useFocus.getState().start("task-1");
    vi.advanceTimersByTime(10 * 60 * 1000);
    // No interval ran; the value must still be right. A throttled background
    // tab would otherwise under-count the session.
    expect(elapsedSeconds(useFocus.getState())).toBe(600);
  });

  it("banks time across a pause and keeps counting on resume", () => {
    const f = useFocus.getState();
    f.start("task-1");
    vi.advanceTimersByTime(4 * 60 * 1000);
    useFocus.getState().pause();
    expect(elapsedSeconds(useFocus.getState())).toBe(240);

    // Time passing while paused must not be counted.
    vi.advanceTimersByTime(60 * 60 * 1000);
    expect(elapsedSeconds(useFocus.getState())).toBe(240);

    useFocus.getState().resume();
    vi.advanceTimersByTime(60 * 1000);
    expect(elapsedSeconds(useFocus.getState())).toBe(300);
  });

  it("pausing twice does not double-bank", () => {
    useFocus.getState().start("task-1");
    vi.advanceTimersByTime(2 * 60 * 1000);
    useFocus.getState().pause();
    useFocus.getState().pause();
    expect(elapsedSeconds(useFocus.getState())).toBe(120);
  });

  it("finish returns the total and clears the session", () => {
    useFocus.getState().start("task-1");
    vi.advanceTimersByTime(90 * 1000);
    expect(useFocus.getState().finish()).toBe(90);
    expect(useFocus.getState().taskId).toBeUndefined();
    expect(elapsedSeconds(useFocus.getState())).toBe(0);
  });
});
