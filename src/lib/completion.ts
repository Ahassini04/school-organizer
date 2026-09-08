import type { Assessment, Course, Task } from "@/lib/types";
import { ACCENT_VAR } from "@/lib/ui";

export interface CourseCompletion {
  code: string;
  color: string;
  /** Share of assessed weight that has a mark against it, 0-100. */
  graded: number;
  gradedWeight: number;
  totalWeight: number;
  /** Share of this course's tasks that are done, 0-100. */
  work: number;
  done: number;
  tasks: number;
}

/**
 * Completion per course, for both halves of "am I on top of this": how much of
 * the *grade* is settled, and how much of the *work* is finished. They
 * diverge — a course can be most of the way worked and barely graded — and
 * seeing that gap is the point of showing them side by side.
 */
export function completionByCourse(
  courses: Course[],
  assessments: Assessment[],
  tasks: Task[],
): CourseCompletion[] {
  return courses.map((course) => {
    const mine = assessments.filter((a) => a.courseId === course.id);
    const totalWeight = mine.reduce((n, a) => n + a.weight, 0);
    // A mark of zero is still a mark, so test for the field, not truthiness.
    const gradedWeight = mine
      .filter((a) => a.gradeEarned !== undefined)
      .reduce((n, a) => n + a.weight, 0);
    const courseTasks = tasks.filter((t) => t.courseId === course.id);
    const done = courseTasks.filter((t) => t.status === "done").length;
    return {
      code: course.code,
      color: ACCENT_VAR[course.accent],
      graded: totalWeight ? Math.round((gradedWeight / totalWeight) * 100) : 0,
      gradedWeight,
      totalWeight,
      work: courseTasks.length ? Math.round((done / courseTasks.length) * 100) : 0,
      done,
      tasks: courseTasks.length,
    };
  });
}
