import { describe, expect, it } from "vitest";
import { byDueDate, urgency } from "./ui";

describe("urgency", () => {
  it("escalates from ok through warn to danger as a date approaches", () => {
    expect(urgency(20).tone).toBe("ok");
    expect(urgency(5).tone).toBe("warn");
    expect(urgency(1).tone).toBe("warn");
    expect(urgency(0).tone).toBe("danger");
  });

  it("counts an overdue item in days late", () => {
    expect(urgency(-3)).toEqual({ tone: "danger", text: "3d overdue" });
  });

  it("has a distinct state for no date at all", () => {
    expect(urgency(null).tone).toBe("none");
  });
});

describe("byDueDate", () => {
  const at = (dueAt?: string) => ({ dueAt });

  it("puts the soonest deadline first", () => {
    const rows = [at("2026-11-02T03:59:00.000Z"), at("2026-09-20T03:59:00.000Z")];
    expect(rows.sort(byDueDate).map((r) => r.dueAt)).toEqual([
      "2026-09-20T03:59:00.000Z",
      "2026-11-02T03:59:00.000Z",
    ]);
  });

  it("sinks undated work to the bottom, not the top", () => {
    // The bug this guards against is treating a missing date as the epoch,
    // which parks everything undated above the most urgent deadline.
    const rows = [at(undefined), at("2026-09-20T03:59:00.000Z"), at(undefined)];
    expect(rows.sort(byDueDate).map((r) => r.dueAt)).toEqual([
      "2026-09-20T03:59:00.000Z",
      undefined,
      undefined,
    ]);
  });

  it("treats two undated rows as equal, so a tiebreaker can decide", () => {
    expect(byDueDate(at(undefined), at(undefined))).toBe(0);
  });

  it("orders across a year boundary", () => {
    expect(
      byDueDate(at("2027-01-05T00:00:00.000Z"), at("2026-12-22T00:00:00.000Z")),
    ).toBe(1);
  });
});
