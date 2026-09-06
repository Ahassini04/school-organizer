/** Short, sortable-enough ids. Collision risk is irrelevant at one user's scale. */
export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Sparse positions so reordering never has to rewrite siblings. */
export function positionAfter(positions: number[]): number {
  return (positions.length ? Math.max(...positions) : 0) + 1000;
}
