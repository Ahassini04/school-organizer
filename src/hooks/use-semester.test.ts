import { describe, expect, it } from "vitest";
import { resolveSemester, sortSemesters } from "./use-semester";
import type { Semester } from "@/lib/types";

function sem(p: Partial<Semester> & { id: string }): Semester {
  return {
    name: p.id,
    term: "fall",
    year: 2026,
    startDate: "2026-09-08",
    endDate: "2026-12-22",
    isActive: false,
    ...p,
  };
}

const FALL26 = sem({ id: "f26", term: "fall", year: 2026 });
const WINTER27 = sem({ id: "w27", term: "winter", year: 2027 });
const SUMMER27 = sem({ id: "s27", term: "summer", year: 2027 });

describe("sortSemesters", () => {
  it("puts the newest term first", () => {
    const order = sortSemesters([FALL26, WINTER27, SUMMER27]).map((r) => r.id);
    expect(order).toEqual(["s27", "w27", "f26"]);
  });

  it("orders terms within a year fall, summer, winter", () => {
    const rows = [
      sem({ id: "w", term: "winter", year: 2027 }),
      sem({ id: "f", term: "fall", year: 2027 }),
      sem({ id: "s", term: "summer", year: 2027 }),
    ];
    expect(sortSemesters(rows).map((r) => r.id)).toEqual(["f", "s", "w"]);
  });

  it("does not mutate its input", () => {
    const rows = [FALL26, WINTER27];
    sortSemesters(rows);
    expect(rows.map((r) => r.id)).toEqual(["f26", "w27"]);
  });
});

describe("resolveSemester", () => {
  it("honours an explicit choice", () => {
    expect(resolveSemester([FALL26, WINTER27], "f26").id).toBe("f26");
  });

  it("falls back to the active row when the choice is gone", () => {
    // The stored id survives deleting the semester it pointed at; scoping the
    // app to nothing would empty every view.
    const rows = [FALL26, { ...WINTER27, isActive: true }];
    expect(resolveSemester(rows, "deleted-id").id).toBe("w27");
  });

  it("falls back to the newest when nothing is flagged active", () => {
    expect(resolveSemester([FALL26, WINTER27]).id).toBe("w27");
  });

  it("returns the seeded term rather than undefined on an empty database", () => {
    // The first paint happens before IndexedDB resolves; every caller reads
    // .startDate off this, so it can never be undefined.
    expect(resolveSemester([]).id).toBe("sem-fall-2026");
  });
});
