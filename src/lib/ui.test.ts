import { describe, expect, it } from "vitest";
import { byDueDate, byStartDate, urgency } from "./ui";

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

describe("byStartDate", () => {
  const t = (startAt?: string, dueAt?: string) => ({ startAt, dueAt });

  it("puts the earliest start first, even with a later deadline", () => {
    const long = t("2026-09-21T04:00:00.000Z", "2026-10-15T03:59:00.000Z");
    const short = t("2026-09-28T04:00:00.000Z", "2026-09-30T03:59:00.000Z");
    expect([short, long].sort(byStartDate)).toEqual([long, short]);
  });

  it("slots a task with no start in at its deadline", () => {
    const dueOnly = t(undefined, "2026-09-25T03:59:00.000Z");
    const later = t("2026-09-27T04:00:00.000Z", "2026-10-01T03:59:00.000Z");
    expect([later, dueOnly].sort(byStartDate)).toEqual([dueOnly, later]);
  });

  it("breaks a tied start on the sooner deadline, and sinks undated work", () => {
    const a = t("2026-09-21T04:00:00.000Z", "2026-10-01T03:59:00.000Z");
    const b = t("2026-09-21T04:00:00.000Z", "2026-09-24T03:59:00.000Z");
    const none = t();
    expect([none, a, b].sort(byStartDate)).toEqual([b, a, none]);
  });
});
