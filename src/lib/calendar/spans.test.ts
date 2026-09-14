import { describe, expect, it } from "vitest";
import { describeWindow, layoutWeekSpans, taskWindow } from "./spans";
import type { Task } from "@/lib/types";

/** 2026-09-14 is a Monday, so this week runs to 2026-09-20. */
const MON = "2026-09-14";
const SUN = "2026-09-20";

function task(p: Partial<Task> & { id: string }): Task {
  return {
    semesterId: "sem",
    title: p.id,
    status: "todo",
    priority: "medium",
    actualMinutes: 0,
    labelIds: [],
    position: 0,
    ...p,
  };
}

/** Whole-day values are written at the times the task editor writes them. */
const at = (d: string, t = "23:59") => `${d}T${t}:00.000-04:00`;

describe("taskWindow", () => {
  it("is null without both ends", () => {
    expect(taskWindow(task({ id: "a", dueAt: at("2026-09-18") }))).toBeNull();
    expect(taskWindow(task({ id: "b", startAt: at("2026-09-14", "09:00") }))).toBeNull();
  });

  it("is null for work that starts and is due the same day", () => {
    const t = task({
      id: "a",
      startAt: at("2026-09-18", "09:00"),
      dueAt: at("2026-09-18"),
    });
    expect(taskWindow(t)).toBeNull();
  });

  it("is null when the dates are reversed", () => {
    const t = task({
      id: "a",
      startAt: at("2026-09-20", "09:00"),
      dueAt: at("2026-09-18"),
    });
    expect(taskWindow(t)).toBeNull();
  });

  it("counts both ends, so Monday to Friday is five days", () => {
    const t = task({
      id: "a",
      startAt: at("2026-09-14", "09:00"),
      dueAt: at("2026-09-18"),
    });
    expect(taskWindow(t)).toEqual({
      start: "2026-09-14",
      end: "2026-09-18",
      days: 5,
    });
  });

  it("reads the day in Toronto, not UTC", () => {
    // 23:59 Toronto on the 18th is 03:59 UTC on the 19th.
    const t = task({
      id: "a",
      startAt: "2026-09-14T13:00:00.000Z",
      dueAt: "2026-09-19T03:59:00.000Z",
    });
    expect(taskWindow(t)?.end).toBe("2026-09-18");
  });
});

describe("layoutWeekSpans", () => {
  const week = (tasks: Task[]) => layoutWeekSpans(tasks, MON, SUN);

  it("ignores tasks without a window", () => {
    const out = week([task({ id: "a", dueAt: at("2026-09-16") })]);
    expect(out.segments).toEqual([]);
    expect(out.lanes).toBe(0);
  });

  it("ignores windows that miss the week entirely", () => {
    const t = task({
      id: "a",
      startAt: at("2026-09-01", "09:00"),
      dueAt: at("2026-09-06"),
    });
    expect(week([t]).segments).toEqual([]);
  });

  it("places a window inside the week on its own lane", () => {
    const t = task({
      id: "a",
      startAt: at("2026-09-15", "09:00"),
      dueAt: at("2026-09-18"),
    });
    const [seg] = week([t]).segments;
    expect(seg).toMatchObject({
      column: 2,
      span: 4,
      lane: 0,
      continuesBefore: false,
      continuesAfter: false,
    });
  });

  it("clips a window that started in an earlier week", () => {
    const t = task({
      id: "a",
      startAt: at("2026-09-09", "09:00"),
      dueAt: at("2026-09-16"),
    });
    expect(week([t]).segments[0]).toMatchObject({
      column: 1,
      span: 3,
      continuesBefore: true,
      continuesAfter: false,
    });
  });

  it("clips a window that runs into a later week", () => {
    const t = task({
      id: "a",
      startAt: at("2026-09-18", "09:00"),
      dueAt: at("2026-09-30"),
    });
    expect(week([t]).segments[0]).toMatchObject({
      column: 5,
      span: 3,
      continuesBefore: false,
      continuesAfter: true,
    });
  });

  it("covers the whole row for a window that swallows the week", () => {
    const t = task({
      id: "a",
      startAt: at("2026-09-01", "09:00"),
      dueAt: at("2026-10-02"),
    });
    expect(week([t]).segments[0]).toMatchObject({
      column: 1,
      span: 7,
      continuesBefore: true,
      continuesAfter: true,
    });
  });

  it("keeps non-overlapping windows on one lane", () => {
    const a = task({
      id: "a",
      startAt: at("2026-09-14", "09:00"),
      dueAt: at("2026-09-15"),
    });
    const b = task({
      id: "b",
      startAt: at("2026-09-16", "09:00"),
      dueAt: at("2026-09-18"),
    });
    const out = week([b, a]);
    expect(out.segments.map((s) => [s.task.id, s.lane])).toEqual([
      ["a", 0],
      ["b", 0],
    ]);
    expect(out.lanes).toBe(1);
  });

  it("stacks windows that overlap by even one day", () => {
    const a = task({
      id: "a",
      startAt: at("2026-09-14", "09:00"),
      dueAt: at("2026-09-16"),
    });
    const b = task({
      id: "b",
      startAt: at("2026-09-16", "09:00"),
      dueAt: at("2026-09-18"),
    });
    const out = week([a, b]);
    expect(out.segments.map((s) => s.lane)).toEqual([0, 1]);
    expect(out.lanes).toBe(2);
  });

  it("puts the longer run on top when two start the same day", () => {
    const short = task({
      id: "short",
      startAt: at("2026-09-14", "09:00"),
      dueAt: at("2026-09-15"),
    });
    const long = task({
      id: "long",
      startAt: at("2026-09-14", "09:00"),
      dueAt: at("2026-09-19"),
    });
    const out = week([short, long]);
    expect(out.segments.map((s) => [s.task.id, s.lane])).toEqual([
      ["long", 0],
      ["short", 1],
    ]);
  });

  it("reuses a freed lane rather than growing the stack", () => {
    const a = task({
      id: "a",
      startAt: at("2026-09-14", "09:00"),
      dueAt: at("2026-09-19"),
    });
    const b = task({
      id: "b",
      startAt: at("2026-09-14", "09:00"),
      dueAt: at("2026-09-15"),
    });
    const c = task({
      id: "c",
      startAt: at("2026-09-16", "09:00"),
      dueAt: at("2026-09-17"),
    });
    const out = week([a, b, c]);
    expect(out.segments.map((s) => [s.task.id, s.lane])).toEqual([
      ["a", 0],
      ["b", 1],
      ["c", 1],
    ]);
    expect(out.lanes).toBe(2);
  });
});

describe("describeWindow", () => {
  const w = { start: "2026-09-14", end: "2026-09-18", days: 5 };

  it("states the length of a window that has not opened", () => {
    expect(describeWindow(w, "2026-09-11")).toEqual({
      text: "5d window",
      progress: 0,
    });
  });

  it("calls the first day day one", () => {
    expect(describeWindow(w, "2026-09-14")).toEqual({
      text: "day 1 of 5",
      progress: 20,
    });
  });

  it("tracks the position through the window", () => {
    expect(describeWindow(w, "2026-09-17").text).toBe("day 4 of 5");
    expect(describeWindow(w, "2026-09-18")).toEqual({
      text: "day 5 of 5",
      progress: 100,
    });
  });

  it("falls back to the length once the window has closed", () => {
    expect(describeWindow(w, "2026-09-21")).toEqual({
      text: "5d window",
      progress: 100,
    });
  });
});
