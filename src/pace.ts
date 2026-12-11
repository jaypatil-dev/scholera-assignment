import { gradeAnswer, type GradeResult } from "./grader";
import type { Question } from "./data";

// Scripts that grade many answers in a row share this. The free tier allows about
// 15 requests per minute, so calls are spaced out, and a failed call is retried after a wait.
export const MIN_GAP_MS = 4500;
const RETRY_WAIT_MS = 30_000;
const MAX_TRIES = 4;

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Grades one answer, waiting and retrying on errors. Returns null if every try failed.
// `grade` defaults to the real grader. A different one can be passed in to compare versions.
export async function gradeWithRetry(
  question: Question,
  answer: string,
  grade: typeof gradeAnswer = gradeAnswer,
): Promise<GradeResult | null> {
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    try {
      return await grade(question, answer);
    } catch {
      if (attempt === MAX_TRIES) return null;
      process.stdout.write("w");
      await sleep(RETRY_WAIT_MS);
    }
  }
  return null;
}
