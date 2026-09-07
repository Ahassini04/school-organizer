import { describe, expect, it } from "vitest";
import { expandMeetings, cancelledDays, teachingWeeks } from "./occurrences";
import { FALL_2026_EVENTS, FALL_2026_SEMESTER } from "@/lib/seed/uoft-fall-2026";
import type { Course, CourseMeeting } from "@/lib/types";

const course: Course = {
  id: "c1",
  semesterId: FALL_2026_SEMESTER.id,
  code: "CSC488",
  title: "Compilers",
  accent: "cobalt",
  credits: 0.5,
};

// Monday lecture — the day that reading week and both holidays fall on.
const mondayLecture: CourseMeeting = {
  id: "m1",
  courseId: "c1",
  kind: "lecture",
  dayOfWeek: 1,
  startTime: "10:00",
  endTime: "12:00",
};

function expand(from: string, to: string) {
  return expandMeetings({
    meetings: [mondayLecture],
    courses: [course],
    events: FALL_2026_EVENTS,
    from,
    to,
    termStart: FALL_2026_SEMESTER.startDate,
    termEnd: FALL_2026_SEMESTER.endDate,
  });
}

describe("cancelledDays", () => {
  it("covers every day of a multi-day closure", () => {
    const days = cancelledDays(FALL_2026_EVENTS);
    for (const d of [
      "2026-10-26",
      "2026-10-27",
      "2026-10-28",
      "2026-10-29",
      "2026-10-30",
    ]) {
      expect(days.has(d)).toBe(true);
    }
  });

  it("does not cancel classes on the first day of term", () => {
    expect(cancelledDays(FALL_2026_EVENTS).has("2026-09-08")).toBe(false);
  });
});

describe("expandMeetings", () => {
  it("generates no lecture during fall reading week", () => {
    const dates = expand("2026-10-19", "2026-11-06").map((o) => o.date);
    expect(dates).toContain("2026-10-19");
    expect(dates).toContain("2026-11-02");
    expect(dates).not.toContain("2026-10-26"); // reading week Monday
  });

  it("generates no lecture on Thanksgiving", () => {
    const dates = expand("2026-10-05", "2026-10-19").map((o) => o.date);
    expect(dates).toContain("2026-10-05");
    expect(dates).not.toContain("2026-10-12"); // Thanksgiving
    expect(dates).toContain("2026-10-19");
  });

  it("does not generate before classes begin or after the term ends", () => {
    const dates = expand("2026-08-24", "2027-01-12").map((o) => o.date);
    expect(dates.every((d) => d >= "2026-09-08")).toBe(true);
    expect(dates.every((d) => d <= "2026-12-22")).toBe(true);
    expect(dates).not.toContain("2026-09-07"); // Labour Day
  });

  it("survives the November DST change without dropping or doubling a class", () => {
    // Toronto falls back on 2026-11-01; the Mondays either side must both exist.
    const dates = expand("2026-10-19", "2026-11-16").map((o) => o.date);
    expect(dates).toContain("2026-11-02");
    expect(dates).toContain("2026-11-09");
    expect(new Set(dates).size).toBe(dates.length);
  });
});

describe("teachingWeeks", () => {
  it("marks reading week as a break and does not give it a teaching number", () => {
    const weeks = teachingWeeks(
      FALL_2026_SEMESTER.startDate,
      FALL_2026_SEMESTER.endDate,
      FALL_2026_EVENTS,
    );
    const readingWeek = weeks.find(
      (w) => w.start <= "2026-10-26" && w.end >= "2026-10-30",
    );
    expect(readingWeek?.isBreak).toBe(true);
    expect(readingWeek?.weekNumber).toBe(0);
  });
});
