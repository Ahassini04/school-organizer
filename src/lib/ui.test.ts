import { describe, expect, it } from "vitest";
import { urgency } from "./ui";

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
