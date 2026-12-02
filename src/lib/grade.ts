/**
 * Listing quality grade. A farmer may let the collection centre grade the produce: the API then
 * stores qualityGrade "UNGRADED" until the centre grades it at stock-in. Never show that value;
 * show `common.grade.ungraded` ("Not graded yet — the centre will grade it") instead.
 */
export const UNGRADED = "UNGRADED";

export function isUngraded(grade: string | null | undefined): boolean {
  return String(grade ?? "").trim().toUpperCase() === UNGRADED;
}
