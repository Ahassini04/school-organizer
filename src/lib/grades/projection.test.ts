import { describe, expect, it } from "vitest";
import { gpaFrom, neededOnRemaining, standing, toLetter } from "./projection";
import type { Assessment } from "@/lib/types";

const a = (id: string, weight: number, earned?: number, max?: number): Assessment => ({
  id,
  courseId: "c",
  title: id,
  kind: "assignment",
  weight,
  gradeEarned: earned,
  gradeMax: max,
});

describe("toLetter", () => {
  it("maps the UofT boundaries", () => {
    expect(toLetter(90).letter).toBe("A+");
    expect(toLetter(85).letter).toBe("A");
    expect(toLetter(80).points).toBe(3.7);
    expect(toLetter(79.9).letter).toBe("B+");
    expect(toLetter(49).letter).toBe("F");
  });
});

describe("standing", () => {
  it("weights graded work rather than averaging raw scores", () => {
    // 10% at 90, 30% at 70 -> heavier item must dominate.
    const s = standing([a("q1", 10, 90, 100), a("mid", 30, 70, 100)]);
    expect(s.gradedWeight).toBe(40);
    expect(s.currentPct).toBeCloseTo(75, 5);
  });

  it("reports no standing before anything is graded", () => {
    const s = standing([a("final", 100)]);
    expect(s.currentPct).toBeNull();
    expect(s.remainingWeight).toBe(100);
  });
});

describe("neededOnRemaining", () => {
  it("computes the mark required on what is left", () => {
    // 50% graded at 80; to finish at 85 you need 90 on the rest.
    const need = neededOnRemaining([a("mid", 50, 80, 100), a("final", 50)], 85);
    expect(need).toBeCloseTo(90, 5);
  });

  it("returns an impossible number rather than clamping", () => {
    const need = neededOnRemaining([a("mid", 80, 40, 100), a("final", 20)], 85);
    expect(need).toBeGreaterThan(100);
  });

  it("returns null when nothing is left to grade", () => {
    expect(neededOnRemaining([a("only", 100, 70, 100)], 85)).toBeNull();
  });
});

describe("gpaFrom", () => {
  it("weights by credit", () => {
    expect(
      gpaFrom([
        { pct: 85, credits: 0.5 },
        { pct: 85, credits: 0.5 },
      ]),
    ).toBeCloseTo(4.0);
    expect(
      gpaFrom([
        { pct: 85, credits: 0.5 },
        { pct: 73, credits: 0.5 },
      ]),
    ).toBeCloseTo(3.5);
  });

  it("ignores ungraded courses", () => {
    expect(
      gpaFrom([
        { pct: 80, credits: 0.5 },
        { pct: null, credits: 0.5 },
      ]),
    ).toBeCloseTo(3.7);
  });
});
