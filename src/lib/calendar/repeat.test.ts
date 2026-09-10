import { describe, expect, it } from "vitest";
import { MAX_OCCURRENCES, describeRepeat, planRepeat } from "./repeat";

const readingWeek = new Set([
  "2026-10-26",
  "2026-10-27",
  "2026-10-28",
  "2026-10-29",
  "2026-10-30",
]);

describe("planRepeat", () => {
  it("returns the single date when nothing repeats", () => {
    const p = planRepeat({ first: "2026-09-18", until: "2026-12-04", freq: "none" });
    expect(p.dates).toEqual(["2026-09-18"]);
  });

  it("returns nothing without a first date", () => {
    expect(planRepeat({ first: "", until: "2026-12-04", freq: "weekly" }).dates).toEqual(
      [],
    );
  });

  it("steps a week at a time and includes the end date when it lands on it", () => {
    const p = planRepeat({ first: "2026-09-18", until: "2026-10-09", freq: "weekly" });
    expect(p.dates).toEqual(["2026-09-18", "2026-09-25", "2026-10-02", "2026-10-09"]);
  });

  it("never runs past the end date", () => {
    const p = planRepeat({ first: "2026-09-18", until: "2026-10-08", freq: "weekly" });
    expect(p.dates).toEqual(["2026-09-18", "2026-09-25", "2026-10-02"]);
  });

  it("steps a fortnight when biweekly", () => {
    const p = planRepeat({ first: "2026-09-18", until: "2026-10-31", freq: "biweekly" });
    expect(p.dates).toEqual(["2026-09-18", "2026-10-02", "2026-10-16", "2026-10-30"]);
  });

  it("collapses to the first when the end date is before it", () => {
    const p = planRepeat({ first: "2026-09-18", until: "2026-09-01", freq: "weekly" });
    expect(p.dates).toEqual(["2026-09-18"]);
  });

  /** The rule that makes this trustworthy: dropped, not moved. */
  it("drops a reading-week occurrence without shifting the cadence", () => {
    const p = planRepeat({
      first: "2026-10-12",
      until: "2026-11-09",
      freq: "weekly",
      skip: readingWeek,
    });
    expect(p.dates).toEqual(["2026-10-12", "2026-10-19", "2026-11-02", "2026-11-09"]);
    expect(p.skipped).toEqual(["2026-10-26"]);
  });

  it("keeps an explicitly chosen first date even on a closed day", () => {
    const p = planRepeat({
      first: "2026-10-26",
      until: "2026-11-02",
      freq: "weekly",
      skip: readingWeek,
    });
    expect(p.dates).toEqual(["2026-10-26", "2026-11-02"]);
    expect(p.skipped).toEqual([]);
  });

  /** DST ends Sun 1 Nov 2026; a whole-day cadence must not drift a day. */
  it("holds its weekday across the DST boundary", () => {
    const p = planRepeat({ first: "2026-10-25", until: "2026-11-15", freq: "weekly" });
    expect(p.dates).toEqual(["2026-10-25", "2026-11-01", "2026-11-08", "2026-11-15"]);
  });

  it("caps a runaway range rather than writing thousands of rows", () => {
    const p = planRepeat({ first: "2026-09-18", until: "2226-09-18", freq: "weekly" });
    expect(p.dates).toHaveLength(MAX_OCCURRENCES);
    expect(p.capped).toBe(true);
  });

  it("does not claim to be capped when the range ends on its own", () => {
    const p = planRepeat({ first: "2026-09-18", until: "2026-10-09", freq: "weekly" });
    expect(p.capped).toBe(false);
  });
});

describe("describeRepeat", () => {
  it("says nothing when only one row will be written", () => {
    const p = planRepeat({ first: "2026-09-18", until: "2026-09-18", freq: "weekly" });
    expect(describeRepeat(p, "task")).toBeUndefined();
  });

  it("leads with the count, which is what the user is agreeing to", () => {
    const p = planRepeat({ first: "2026-09-18", until: "2026-10-09", freq: "weekly" });
    expect(describeRepeat(p, "task")).toMatch(/^Creates 4 tasks, through Fri 9 Oct\./);
  });

  it("names the dates it skipped", () => {
    const p = planRepeat({
      first: "2026-10-12",
      until: "2026-11-09",
      freq: "weekly",
      skip: readingWeek,
    });
    expect(describeRepeat(p, "task")).toContain("1 skipped for reading week");
  });
});
