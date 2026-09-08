import { describe, expect, it } from "vitest";
import { calendarRange, monthsInRange, shiftAnchor } from "./range";

// Tue 13 Oct 2026.
const TODAY = "2026-10-13";

describe("calendarRange", () => {
  it("returns the Monday-to-Sunday week containing the anchor", () => {
    expect(calendarRange("week", TODAY)).toEqual({
      start: "2026-10-12",
      end: "2026-10-18",
    });
  });

  it("pads a month out to whole weeks so the grid is never ragged", () => {
    // October 2026 starts on a Thursday, so the grid opens on Mon 28 Sep.
    const r = calendarRange("month", TODAY);
    expect(r.start).toBe("2026-09-28");
    expect(r.end).toBe("2026-11-01");
  });

  it("spans a whole number of weeks", () => {
    for (const anchor of ["2026-09-01", "2026-10-13", "2027-01-31", "2027-02-14"]) {
      for (const view of ["week", "month"] as const) {
        const { start, end } = calendarRange(view, anchor);
        const days =
          (Date.parse(`${end}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86400000 +
          1;
        expect(days % 7).toBe(0);
      }
    }
  });
});

describe("shiftAnchor", () => {
  it("steps a whole week at a time in both directions", () => {
    expect(shiftAnchor("week", TODAY, 1)).toBe("2026-10-20");
    expect(shiftAnchor("week", TODAY, -2)).toBe("2026-09-29");
  });

  it("lands on the first of the next month, whatever day the anchor is", () => {
    expect(shiftAnchor("month", TODAY, 1)).toBe("2026-11-01");
    expect(shiftAnchor("month", TODAY, -1)).toBe("2026-09-01");
  });

  it("crosses a year boundary without drifting", () => {
    expect(shiftAnchor("month", "2026-12-15", 1)).toBe("2027-01-01");
  });

  it("does not skip February when stepping off a 31-day month", () => {
    // The classic month-arithmetic bug is 31 Jan + 1 month landing in March.
    // Normalising to the 1st first is what prevents it.
    expect(shiftAnchor("month", "2027-01-31", 1)).toBe("2027-02-01");
    expect(calendarRange("month", "2027-02-01")).toEqual({
      start: "2027-02-01",
      end: "2027-02-28",
    });
  });

  it("steps forward and back to where it started", () => {
    let a: string = "2026-10-31";
    for (let i = 0; i < 5; i++) a = shiftAnchor("month", a, 1);
    for (let i = 0; i < 5; i++) a = shiftAnchor("month", a, -1);
    expect(a).toBe("2026-10-01");
  });
});

describe("monthsInRange", () => {
  it("lists the first of every month a term touches, ends included", () => {
    expect(monthsInRange("2026-09-08", "2026-12-22")).toEqual([
      "2026-09-01",
      "2026-10-01",
      "2026-11-01",
      "2026-12-01",
    ]);
  });

  it("returns a single month when the range sits inside one", () => {
    expect(monthsInRange("2026-10-05", "2026-10-30")).toEqual(["2026-10-01"]);
  });

  it("crosses a year boundary", () => {
    expect(monthsInRange("2026-12-15", "2027-02-03")).toEqual([
      "2026-12-01",
      "2027-01-01",
      "2027-02-01",
    ]);
  });
});
