import type { Assessment } from "@/lib/types";

/** UofT 4.0 scale, per the Faculty of Arts & Science grade scale. */
const SCALE: { min: number; letter: string; points: number }[] = [
  { min: 90, letter: "A+", points: 4.0 },
  { min: 85, letter: "A", points: 4.0 },
  { min: 80, letter: "A-", points: 3.7 },
  { min: 77, letter: "B+", points: 3.3 },
  { min: 73, letter: "B", points: 3.0 },
  { min: 70, letter: "B-", points: 2.7 },
  { min: 67, letter: "C+", points: 2.3 },
  { min: 63, letter: "C", points: 2.0 },
  { min: 60, letter: "C-", points: 1.7 },
  { min: 57, letter: "D+", points: 1.3 },
  { min: 53, letter: "D", points: 1.0 },
  { min: 50, letter: "D-", points: 0.7 },
  { min: 0, letter: "F", points: 0.0 },
];

export function toLetter(pct: number): { letter: string; points: number } {
  const band = SCALE.find((b) => pct >= b.min) ?? SCALE[SCALE.length - 1];
  return { letter: band.letter, points: band.points };
}

export interface CourseStanding {
  /** Weight that has actually been graded, 0-100. */
  gradedWeight: number;
  /** Percentage across graded work only — your standing so far. */
  currentPct: number | null;
  /** Percentage assuming ungraded work scores the same as graded work. */
  projectedPct: number | null;
  remainingWeight: number;
}

export function standing(assessments: Assessment[]): CourseStanding {
  const graded = assessments.filter(
    (a) => a.gradeEarned !== undefined && a.gradeMax,
  );
  const gradedWeight = graded.reduce((n, a) => n + a.weight, 0);
  const totalWeight = assessments.reduce((n, a) => n + a.weight, 0);

  if (!gradedWeight) {
    return {
      gradedWeight: 0,
      currentPct: null,
      projectedPct: null,
      remainingWeight: totalWeight,
    };
  }

  const earned = graded.reduce(
    (n, a) => n + (a.gradeEarned! / a.gradeMax!) * a.weight,
    0,
  );
  const currentPct = (earned / gradedWeight) * 100;

  return {
    gradedWeight,
    currentPct,
    projectedPct: currentPct,
    remainingWeight: Math.max(totalWeight - gradedWeight, 0),
  };
}

/**
 * What you need to average across all remaining work to finish on `target`.
 * Returns null when nothing is left, and can legitimately exceed 100 —
 * which is the useful answer, because it means the target is out of reach.
 */
export function neededOnRemaining(
  assessments: Assessment[],
  targetPct: number,
): number | null {
  const s = standing(assessments);
  if (s.remainingWeight <= 0) return null;
  const earnedPoints = ((s.currentPct ?? 0) / 100) * s.gradedWeight;
  const totalWeight = s.gradedWeight + s.remainingWeight;
  const needPoints = (targetPct / 100) * totalWeight - earnedPoints;
  return (needPoints / s.remainingWeight) * 100;
}

export function gpaFrom(
  courses: { pct: number | null; credits: number }[],
): number | null {
  const graded = courses.filter((c) => c.pct !== null);
  if (!graded.length) return null;
  const credits = graded.reduce((n, c) => n + c.credits, 0);
  if (!credits) return null;
  const points = graded.reduce(
    (n, c) => n + toLetter(c.pct!).points * c.credits,
    0,
  );
  return points / credits;
}
