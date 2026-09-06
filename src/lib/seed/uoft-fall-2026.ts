import type { AcademicEvent, Semester } from "@/lib/types";

/**
 * University of Toronto -- Fall 2026 (F) sessional dates.
 *
 * Source: SGS 2026-2027 Sessional Dates calendar, cross-checked against a
 * second published calendar. artsci.calendar.utoronto.ca blocked automated
 * access (HTTP 403) at the time of writing, so please sanity-check these
 * against YOUR faculty's calendar -- UTM and UTSC in particular observe a
 * DIFFERENT fall reading week, and add/drop deadlines vary by faculty.
 *
 * Everything here is editable in Settings -> Term dates; this file only
 * provides the first-run defaults.
 */

export const FALL_2026_SEMESTER: Semester = {
  id: "sem-fall-2026",
  name: "Fall 2026",
  term: "fall",
  year: 2026,
  startDate: "2026-09-08",
  endDate: "2026-12-22",
  isActive: true,
};

export const FALL_2026_EVENTS: AcademicEvent[] = [
  {
    id: "evt-labour-day",
    semesterId: FALL_2026_SEMESTER.id,
    title: "Labour Day",
    kind: "holiday",
    startDate: "2026-09-07",
    endDate: "2026-09-07",
    source: "uoft",
    cancelsClasses: true,
    note: "University closed.",
  },
  {
    id: "evt-classes-begin",
    semesterId: FALL_2026_SEMESTER.id,
    title: "Classes begin",
    kind: "term_boundary",
    startDate: "2026-09-08",
    endDate: "2026-09-08",
    source: "uoft",
    cancelsClasses: false,
    note: "Fall (F) and Fall-Winter (Y) courses begin.",
  },
  {
    id: "evt-thanksgiving",
    semesterId: FALL_2026_SEMESTER.id,
    title: "Thanksgiving",
    kind: "holiday",
    startDate: "2026-10-12",
    endDate: "2026-10-12",
    source: "uoft",
    cancelsClasses: true,
    note: "University closed.",
  },
  {
    id: "evt-reading-week",
    semesterId: FALL_2026_SEMESTER.id,
    title: "Fall Reading Week",
    kind: "reading_week",
    startDate: "2026-10-26",
    endDate: "2026-10-30",
    source: "uoft",
    cancelsClasses: true,
    note: "No classes. Verify against your faculty -- UTM/UTSC differ.",
  },
  {
    id: "evt-last-day-classes",
    semesterId: FALL_2026_SEMESTER.id,
    title: "Last day of classes",
    kind: "term_boundary",
    startDate: "2026-12-08",
    endDate: "2026-12-08",
    source: "uoft",
    cancelsClasses: false,
  },
  {
    id: "evt-study-day",
    semesterId: FALL_2026_SEMESTER.id,
    title: "Study day",
    kind: "term_boundary",
    startDate: "2026-12-09",
    endDate: "2026-12-09",
    source: "uoft",
    cancelsClasses: true,
  },
  {
    id: "evt-exams",
    semesterId: FALL_2026_SEMESTER.id,
    title: "Final examination period",
    kind: "exam_period",
    startDate: "2026-12-10",
    endDate: "2026-12-22",
    source: "uoft",
    cancelsClasses: true,
  },
  {
    id: "evt-winter-closure",
    semesterId: FALL_2026_SEMESTER.id,
    title: "University closed (winter break)",
    kind: "holiday",
    startDate: "2026-12-24",
    endDate: "2027-01-05",
    source: "uoft",
    cancelsClasses: true,
  },
];
