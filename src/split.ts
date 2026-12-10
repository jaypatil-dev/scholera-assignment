import type { StudentAnswer } from "./data";

export type SplitName = "dev" | "validation" | "test";

// Splits the labeled answers three ways:
//   dev (40%)         we read these errors and write the prompt from them
//   validation (20%)  we check that a change also helps answers we did not read, and pick between variants
//   test (40%)        we run these once, at the end, so the final numbers are honest
//
// The split is stratified: answers are sorted by question and then by the professor's
// score, and dealt out in a repeating pattern of five. So each split gets the same share
// of every question and of every score. It uses no randomness, so everyone gets the same
// split every time.
//
// This only decides which labeled answers we tune on. The grader never sees it.
const PATTERN: SplitName[] = ["dev", "test", "validation", "dev", "test"];

export function assignSplits(answers: StudentAnswer[]): Map<string, SplitName> {
  const sorted = [...answers].sort(
    (a, b) =>
      a.questionId.localeCompare(b.questionId) ||
      a.professorScore - b.professorScore ||
      a.id.localeCompare(b.id),
  );
  const splits = new Map<string, SplitName>();
  sorted.forEach((a, i) => splits.set(a.id, PATTERN[i % PATTERN.length]));
  return splits;
}