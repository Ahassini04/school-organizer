import { describe, expect, it } from "vitest";
import { hours, urgency } from "./ui";

describe("hours", () => {
  it("reads sub-hour durations in minutes", () => {
    expect(hours(15)).toBe("15m");
    expect(hours(45)).toBe("45m");
    expect(hours(59)).toBe("59m");
  });

  it("drops a trailing .0 on whole hours", () => {
    expect(hours(60)).toBe("1h");
    expect(hours(480)).toBe("8h");
  });

  it("rounds to one decimal rather than showing false precision", () => {
    // 215 minutes used to render as "3.58h" — nobody plans to that resolution.
    expect(hours(215)).toBe("3.6h");
    expect(hours(400)).toBe("6.7h");
    expect(hours(4570)).toBe("76.2h");
  });

  it("renders nothing as an em dash rather than 0h", () => {
    expect(hours(0)).toBe("—");
    expect(hours(undefined)).toBe("—");
  });
});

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
