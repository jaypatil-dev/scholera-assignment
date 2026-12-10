import { APICallError, generateText, Output, RetryError } from "ai";
import { z } from "zod";
import { getModel } from "./model";
import type { Question } from "./data";
import { loadRubric } from "./rubric";

export type GradeResult = {
  score: number | null; // 0-4, or null if we couldn't read a score
  raw: string; // the model's full reply
};

// The model must return exactly this shape. The score is a whole number from 0 to 4.
export const gradeSchema = z.object({
  score: z.number().int().min(0).max(4),
  explanation: z.string(),
});

const MAX_TRIES = 2;

// We run this exact function on answers you haven't seen.
// Change anything inside it, but keep the name, inputs, and return shape.

export async function gradeAnswer(question: Question, answer: string): Promise<GradeResult> {
  
  // The professor's full rubric says what each score from 0 to 4 means. If it can't be
  // found for this question, fall back to the one-line summary.
  const rubric = loadRubric(question.id);
  const criteria = rubric
    ? `Rubric (what each score from 0 to 4 means):\n${rubric}`
    : `What a good answer covers: ${question.rubricSummary}`;

  const prompt = `You are a teaching assistant grading a short answer from an intro data structures course.

Question: ${question.text}
${criteria}

Student answer:
${answer}

Grade the answer using the rubric. Give a whole-number score from 0 to 4, and a brief explanation.`;

  let lastError = "";
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    try {
      const { output } = await generateText({
        model: getModel(),
        temperature: 0,
        output: Output.object({ schema: gradeSchema }),
        prompt,
      });
      return { score: output.score, raw: JSON.stringify(output) };
    } catch (err) {
      // Rate limits and network errors are not the model's fault. Let the caller handle them.
      if (RetryError.isInstance(err) || APICallError.isInstance(err)) throw err;
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  // The model kept returning something we couldn't read as a valid score.
  return { score: null, raw: `Invalid model output after ${MAX_TRIES} tries: ${lastError}` };
}