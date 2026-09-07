import { describe, expect, it } from "vitest";
import { calendarRange } from "./range";

// Tue 13 Oct 2026.
const TODAY = "2026-10-13";

describe("calendarRange", () => {
  it("returns the Monday-to-Sunday week containing today", () => {
    expect(calendarRange("week", 0, TODAY)).toEqual({
      start: "2026-10-12",
      end: "2026-10-18",
    });
  });

  it("steps a whole week at a time in both directions", () => {
    expect(calendarRange("week", 1, TODAY).start).toBe("2026-10-19");
    expect(calendarRange("week", -2, TODAY).start).toBe("2026-09-28");
  });

  it("pads a month out to whole weeks so the grid is never ragged", () => {
    // October 2026 starts on a Thursday, so the grid opens on Mon 28 Sep.
    const r = calendarRange("month", 0, TODAY);
    expect(r.start).toBe("2026-09-28");
    expect(r.end).toBe("2026-11-01");
  });

  it("crosses a year boundary without drifting", () => {
    const r = calendarRange("month", 3, TODAY); // January 2027
    expect(r.start).toBe("2026-12-28");
    expect(r.end).toBe("2027-01-31");
  });

  it("does not skip February when stepping from a 31-day month", () => {
    // The classic month-arithmetic bug is 31 Jan + 1 month landing in March.
    // It must clamp to 28 Feb and show February; 1 Feb 2027 is itself a Monday.
    const r = calendarRange("month", 1, "2027-01-31");
    expect(r).toEqual({ start: "2027-02-01", end: "2027-02-28" });
  });

  it("spans a whole number of weeks", () => {
    for (const off of [-2, 0, 1, 5]) {
      for (const view of ["week", "month"] as const) {
        const { start, end } = calendarRange(view, off, TODAY);
        const days =
          (Date.parse(`${end}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86400000 +
          1;
        expect(days % 7).toBe(0);
      }
    }
  });
});
